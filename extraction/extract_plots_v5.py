#!/usr/bin/env python3
"""
Plot extraction with aggressive text detection.
Focus on finding dark text regions within light plot backgrounds.
"""
import cv2
import numpy as np
from PIL import Image
import pytesseract
import json
import os
from collections import defaultdict
import re

Image.MAX_IMAGE_PIXELS = None

BLOCK_REGION = {
    'name': 'Block_C_CKC',
    'x1': 5600,
    'y1': 2800,
    'x2': 7600,
    'y2': 4200,
    'description': 'Block C area including CKC park and surrounding residential plots'
}

PIXELS_PER_FOOT = 5.5

class TextFocusedExtractor:
    def __init__(self, image_path, output_dir):
        self.image_path = image_path
        self.output_dir = output_dir
        self.plots = []
        self.parks = []
        self.roads = []
        self.stats = defaultdict(int)
        self.full_image = None
        self.full_np = None
        
    def load_images(self, region_config):
        """Load full image and region."""
        print("Loading images...")
        self.region_config = region_config
        
        self.full_image = Image.open(self.image_path)
        self.full_np = np.array(self.full_image)
        if len(self.full_np.shape) > 2 and self.full_np.shape[2] == 4:
            self.full_np = self.full_np[:, :, :3]
        
        print(f"Full image size: {self.full_image.size}")
        
        # Extract region
        x1, y1, x2, y2 = region_config['x1'], region_config['y1'], region_config['x2'], region_config['y2']
        self.region_np = self.full_np[y1:y2, x1:x2]
        self.region_gray = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2GRAY)
        self.region_hsv = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2HSV)
        
        # Save region
        region_path = os.path.join(self.output_dir, f"{region_config['name']}_region.png")
        Image.fromarray(self.region_np).save(region_path)
        print(f"Region size: {x2-x1} x {y2-y1}")
        
    def find_text_in_region(self, roi_full):
        """Find text regions using MSER and connected components."""
        if roi_full.size == 0 or roi_full.shape[0] < 20 or roi_full.shape[1] < 20:
            return None, 0
        
        # Convert to grayscale
        if len(roi_full.shape) == 3:
            gray = cv2.cvtColor(roi_full, cv2.COLOR_RGB2GRAY)
        else:
            gray = roi_full.copy()
        
        # Find dark pixels (text is typically dark)
        # The background is peach (~255, 224, 180), text is dark (~50-100)
        _, text_mask = cv2.threshold(gray, 120, 255, cv2.THRESH_BINARY_INV)
        
        # Clean up with morphology
        kernel = np.ones((2, 2), np.uint8)
        text_mask = cv2.morphologyEx(text_mask, cv2.MORPH_CLOSE, kernel)
        text_mask = cv2.morphologyEx(text_mask, cv2.MORPH_OPEN, kernel)
        
        # Find connected components that look like text
        num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(text_mask)
        
        # Filter for text-like components (small, roughly square aspect ratio)
        text_regions = []
        for i in range(1, num_labels):
            x, y, w, h, area = stats[i]
            
            # Text characters are typically small and have certain aspect ratios
            if 5 < area < 500 and 3 < h < 50 and 2 < w < 40:
                aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 10
                if aspect < 4:
                    text_regions.append((x, y, w, h, area))
        
        if not text_regions:
            return None, 0
        
        # Find bounding box of all text regions
        if len(text_regions) >= 2:
            xs = [r[0] for r in text_regions]
            ys = [r[1] for r in text_regions]
            ws = [r[0] + r[2] for r in text_regions]
            hs = [r[1] + r[3] for r in text_regions]
            
            text_x = min(xs)
            text_y = min(ys)
            text_w = max(ws) - text_x
            text_h = max(hs) - text_y
            
            # Crop just the text area with padding
            pad = 5
            text_x = max(0, text_x - pad)
            text_y = max(0, text_y - pad)
            text_roi = gray[text_y:text_y+text_h+2*pad, text_x:text_x+text_w+2*pad]
            
            if text_roi.size == 0:
                return None, 0
            
            return text_roi, len(text_regions)
        
        return None, 0
    
    def ocr_text_region(self, text_roi):
        """OCR a detected text region."""
        if text_roi is None or text_roi.size == 0:
            return None, 0
        
        # Upscale significantly
        scale = max(3, min(8, 100 // min(text_roi.shape[:2])))
        text_large = cv2.resize(text_roi, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        # Binarize
        _, binary = cv2.threshold(text_large, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Try both normal and inverted
        inverted = cv2.bitwise_not(binary)
        
        best_number = None
        best_conf = 0
        
        configs = [
            '--psm 7 -c tessedit_char_whitelist=0123456789',
            '--psm 8 -c tessedit_char_whitelist=0123456789',
            '--psm 13 -c tessedit_char_whitelist=0123456789',
        ]
        
        for img in [binary, inverted]:
            for config in configs:
                try:
                    data = pytesseract.image_to_data(
                        Image.fromarray(img),
                        config=config,
                        output_type=pytesseract.Output.DICT
                    )
                    
                    for i, text in enumerate(data['text']):
                        conf = int(data['conf'][i])
                        text = text.strip()
                        
                        if conf > 15 and text:
                            numbers = re.findall(r'\d{1,4}', text)
                            for num in numbers:
                                num_int = int(num)
                                if 1 <= num_int <= 2000 and conf > best_conf:
                                    best_number = num
                                    best_conf = conf
                except:
                    continue
        
        return best_number, best_conf
    
    def direct_ocr_full_roi(self, roi_full):
        """Direct OCR on the full ROI as fallback."""
        if roi_full.size == 0:
            return None, 0
        
        if len(roi_full.shape) == 3:
            gray = cv2.cvtColor(roi_full, cv2.COLOR_RGB2GRAY)
        else:
            gray = roi_full.copy()
        
        # Upscale
        scale = max(2, min(4, 80 // min(gray.shape[:2])))
        gray_large = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        # CLAHE
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray_large)
        
        # Binarize
        _, binary = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        inverted = cv2.bitwise_not(binary)
        
        best_number = None
        best_conf = 0
        
        for img in [binary, inverted]:
            try:
                config = '--psm 6 -c tessedit_char_whitelist=0123456789'
                data = pytesseract.image_to_data(
                    Image.fromarray(img),
                    config=config,
                    output_type=pytesseract.Output.DICT
                )
                
                for i, text in enumerate(data['text']):
                    conf = int(data['conf'][i])
                    text = text.strip()
                    
                    if conf > 10 and text:
                        numbers = re.findall(r'\d{1,4}', text)
                        for num in numbers:
                            num_int = int(num)
                            if 1 <= num_int <= 2000 and conf > best_conf:
                                best_number = num
                                best_conf = conf
            except:
                continue
        
        return best_number, best_conf
    
    def segment_plots(self):
        """Segment plots using connected components."""
        print("\nSegmenting plots...")
        
        # Detect black outlines
        _, binary = cv2.threshold(self.region_gray, 80, 255, cv2.THRESH_BINARY_INV)
        edges = cv2.Canny(self.region_gray, 50, 150)
        combined = cv2.bitwise_or(binary, edges)
        
        kernel = np.ones((2, 2), np.uint8)
        combined = cv2.dilate(combined, kernel, iterations=1)
        
        # Invert to get plot regions
        inverted = cv2.bitwise_not(combined)
        inverted = cv2.erode(inverted, kernel, iterations=1)
        
        num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(inverted, connectivity=8)
        print(f"Found {num_labels - 1} connected components")
        
        filtered_regions = []
        
        for i in range(1, num_labels):
            area = stats[i, cv2.CC_STAT_AREA]
            x = stats[i, cv2.CC_STAT_LEFT]
            y = stats[i, cv2.CC_STAT_TOP]
            w = stats[i, cv2.CC_STAT_WIDTH]
            h = stats[i, cv2.CC_STAT_HEIGHT]
            
            if 500 < area < 100000:
                aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 10
                
                if aspect < 6:
                    mask = (labels == i).astype(np.uint8) * 255
                    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    
                    if contours:
                        contour = contours[0]
                        perimeter = cv2.arcLength(contour, True)
                        epsilon = 0.015 * perimeter
                        approx = cv2.approxPolyDP(contour, epsilon, True)
                        
                        if len(approx) >= 4:
                            filtered_regions.append({
                                'label': i,
                                'area': area,
                                'bbox': (x, y, w, h),
                                'centroid': (int(centroids[i][0]), int(centroids[i][1])),
                                'contour': contour,
                                'approx': approx,
                                'mask': mask
                            })
        
        print(f"Filtered to {len(filtered_regions)} valid regions")
        return filtered_regions
    
    def classify_region(self, mask):
        """Classify region by color."""
        h_values = self.region_hsv[:, :, 0][mask > 0]
        s_values = self.region_hsv[:, :, 1][mask > 0]
        v_values = self.region_hsv[:, :, 2][mask > 0]
        
        if len(h_values) == 0:
            return 'unknown'
        
        avg_h = np.mean(h_values)
        avg_s = np.mean(s_values)
        avg_v = np.mean(v_values)
        
        if avg_s < 25 and 150 < avg_v < 200:
            return 'road'
        if 35 < avg_h < 85 and avg_s > 40:
            return 'park'
        if 10 < avg_h < 30 and avg_s > 30 and avg_v > 180:
            return 'residential'
        if 15 < avg_h < 25 and avg_s > 60:
            return 'commercial'
        
        return 'unknown'
    
    def infer_missing_numbers(self):
        """Infer missing plot numbers from neighbors."""
        print("\nInferring missing plot numbers...")
        
        # Group by row
        rows = defaultdict(list)
        for i, plot in enumerate(self.plots):
            cy = plot['centroid_px'][1]
            row_key = cy // 40
            rows[row_key].append((i, plot))
        
        inferred = 0
        
        for row_key, row_plots in rows.items():
            row_plots.sort(key=lambda x: x[1]['centroid_px'][0])
            
            known = [(i, int(p['plot_no'])) for i, p in row_plots 
                     if p['plot_no'] and p['plot_no'].isdigit()]
            
            if len(known) >= 2:
                for j in range(len(known) - 1):
                    idx1, num1 = known[j]
                    idx2, num2 = known[j + 1]
                    diff = num2 - num1
                    
                    if 1 <= diff <= 15:
                        for idx, plot in row_plots:
                            if plot['plot_no'] is None:
                                cx = plot['centroid_px'][0]
                                cx1 = self.plots[idx1]['centroid_px'][0]
                                cx2 = self.plots[idx2]['centroid_px'][0]
                                
                                if cx1 < cx < cx2:
                                    ratio = (cx - cx1) / (cx2 - cx1)
                                    inferred_num = int(num1 + ratio * diff)
                                    
                                    if num1 < inferred_num < num2:
                                        self.plots[idx]['plot_no'] = str(inferred_num)
                                        self.plots[idx]['inferred'] = True
                                        self.plots[idx]['confidence'] = 65
                                        inferred += 1
        
        # Also try column-wise inference
        cols = defaultdict(list)
        for i, plot in enumerate(self.plots):
            cx = plot['centroid_px'][0]
            col_key = cx // 40
            cols[col_key].append((i, plot))
        
        for col_key, col_plots in cols.items():
            col_plots.sort(key=lambda x: x[1]['centroid_px'][1])
            
            known = [(i, int(p['plot_no'])) for i, p in col_plots 
                     if p['plot_no'] and p['plot_no'].isdigit()]
            
            if len(known) >= 2:
                for j in range(len(known) - 1):
                    idx1, num1 = known[j]
                    idx2, num2 = known[j + 1]
                    diff = num2 - num1
                    
                    if 1 <= abs(diff) <= 20:
                        for idx, plot in col_plots:
                            if plot['plot_no'] is None:
                                cy = plot['centroid_px'][1]
                                cy1 = self.plots[idx1]['centroid_px'][1]
                                cy2 = self.plots[idx2]['centroid_px'][1]
                                
                                if cy1 < cy < cy2:
                                    ratio = (cy - cy1) / (cy2 - cy1)
                                    inferred_num = int(num1 + ratio * diff)
                                    
                                    if (diff > 0 and num1 < inferred_num < num2) or \
                                       (diff < 0 and num2 < inferred_num < num1):
                                        self.plots[idx]['plot_no'] = str(inferred_num)
                                        self.plots[idx]['inferred'] = True
                                        self.plots[idx]['confidence'] = 65
                                        inferred += 1
        
        print(f"Inferred {inferred} plot numbers")
        self.stats['inferred'] = inferred
        
    def extract_all(self):
        """Main extraction."""
        self.load_images(self.region_config)
        regions = self.segment_plots()
        
        x1, y1 = self.region_config['x1'], self.region_config['y1']
        
        print(f"\nProcessing {len(regions)} regions...")
        
        for i, region in enumerate(regions):
            if i % 25 == 0:
                print(f"  Processing {i}/{len(regions)}...")
            
            plot_type = self.classify_region(region['mask'])
            
            if plot_type == 'road':
                self.roads.append(region)
                continue
            
            # Get full-res crop
            x, y, w, h = region['bbox']
            pad = 5
            full_x = x1 + x - pad
            full_y = y1 + y - pad
            
            roi_full = self.full_np[
                max(0, full_y):full_y + h + 2*pad,
                max(0, full_x):full_x + w + 2*pad
            ]
            
            # Try text-focused detection first
            text_roi, text_count = self.find_text_in_region(roi_full)
            
            if text_roi is not None and text_count >= 2:
                plot_no, confidence = self.ocr_text_region(text_roi)
            else:
                plot_no, confidence = self.direct_ocr_full_roi(roi_full)
            
            pts = region['approx'].reshape(-1, 2).tolist()
            area_sqft = region['area'] / (PIXELS_PER_FOOT ** 2)
            
            item = {
                'id': len(self.plots) if plot_type != 'park' else f"park_{len(self.parks)}",
                'plot_no': plot_no,
                'type': plot_type,
                'confidence': confidence,
                'needs_review': confidence < 50 or plot_no is None,
                'inferred': False,
                'area_px': int(region['area']),
                'area_sqft_approx': round(area_sqft, 1),
                'polygon_px': pts,
                'centroid_px': list(region['centroid'])
            }
            
            if plot_type == 'park':
                self.parks.append(item)
            else:
                self.plots.append(item)
                if plot_no:
                    self.stats['ocr_success'] += 1
                    if confidence >= 50:
                        self.stats['high_conf'] += 1
        
        # Inference
        self.infer_missing_numbers()
        
        total = len(self.plots)
        identified = sum(1 for p in self.plots if p['plot_no'])
        
        print(f"\nResults:")
        print(f"  Plots: {total}")
        print(f"  OCR success: {self.stats['ocr_success']}")
        print(f"  Inferred: {self.stats['inferred']}")
        print(f"  Total identified: {identified} ({identified/total*100:.1f}%)")
        
    def to_geojson(self):
        """Convert to GeoJSON."""
        features = []
        
        for plot in self.plots:
            coords = [list(c) for c in plot['polygon_px']]
            if len(coords) < 3:
                continue
            coords.append(coords[0])
            
            features.append({
                'type': 'Feature',
                'geometry': {'type': 'Polygon', 'coordinates': [coords]},
                'properties': {
                    'id': plot['id'],
                    'plot_no': plot['plot_no'],
                    'type': plot['type'],
                    'area_sqft_approx': plot['area_sqft_approx'],
                    'confidence': round(plot['confidence'], 1),
                    'needs_review': plot['needs_review'],
                    'inferred': plot.get('inferred', False),
                    'status': 'available',
                    'centroid': plot['centroid_px']
                }
            })
        
        for park in self.parks:
            coords = [list(c) for c in park['polygon_px']]
            if len(coords) < 3:
                continue
            coords.append(coords[0])
            
            features.append({
                'type': 'Feature',
                'geometry': {'type': 'Polygon', 'coordinates': [coords]},
                'properties': {
                    'id': park['id'],
                    'type': 'park',
                    'name': f"Park {str(park['id']).split('_')[-1]}",
                    'centroid': park['centroid_px']
                }
            })
        
        total = len(self.plots)
        identified = sum(1 for p in self.plots if p['plot_no'])
        
        return {
            'type': 'FeatureCollection',
            'metadata': {
                'block': self.region_config['name'],
                'coordinate_system': 'pixel',
                'scale': {'pixels_per_foot': PIXELS_PER_FOOT},
                'region_bounds': self.region_config,
                'stats': {
                    'total_plots': total,
                    'total_parks': len(self.parks),
                    'ocr_success': self.stats['ocr_success'],
                    'inferred': self.stats['inferred'],
                    'total_identified': identified,
                    'identification_rate': round(identified/total*100, 1) if total else 0,
                    'needs_review': total - identified
                }
            },
            'features': features
        }
    
    def save_geojson(self, filename):
        """Save to file."""
        path = os.path.join(self.output_dir, filename)
        with open(path, 'w') as f:
            json.dump(self.to_geojson(), f, indent=2)
        print(f"Saved to {path}")


def main():
    extractor = TextFocusedExtractor(
        "/agent/repos/union-town-map/data/master-plan.jpg",
        "/agent/repos/union-town-map/data/geojson"
    )
    extractor.region_config = BLOCK_REGION
    extractor.extract_all()
    extractor.save_geojson('block_c_plots_v5.geojson')


if __name__ == "__main__":
    main()
