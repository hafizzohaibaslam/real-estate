#!/usr/bin/env python3
"""
Enhanced plot extraction with high-accuracy OCR.
Target: 80%+ plot number recognition rate.

Improvements:
1. Full-resolution crop per polygon
2. Rotation to main axis (numbers follow street direction)
3. Better preprocessing (CLAHE, binarization, morphology)
4. Multiple OCR passes with different settings
5. Neighbor sequence inference for missing numbers
"""
import cv2
import numpy as np
from PIL import Image
import pytesseract
import json
import os
from collections import defaultdict
from scipy import ndimage
import re
import math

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

class EnhancedPlotExtractor:
    def __init__(self, image_path, output_dir):
        self.image_path = image_path
        self.output_dir = output_dir
        self.plots = []
        self.parks = []
        self.roads = []
        self.stats = defaultdict(int)
        self.full_image = None
        
    def load_full_image(self):
        """Load the full master plan for high-res crops."""
        print("Loading full master plan...")
        self.full_image = Image.open(self.image_path)
        print(f"Full image size: {self.full_image.size}")
        
    def load_region(self, region_config):
        """Load a specific region from the master plan."""
        print(f"Loading region: {region_config['name']}")
        self.region_config = region_config
        
        self.region = self.full_image.crop((
            region_config['x1'], 
            region_config['y1'], 
            region_config['x2'], 
            region_config['y2']
        ))
        
        self.region_np = np.array(self.region)
        if len(self.region_np.shape) > 2 and self.region_np.shape[2] == 4:
            self.region_np = self.region_np[:, :, :3]
        
        self.region_bgr = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2BGR)
        self.region_hsv = cv2.cvtColor(self.region_bgr, cv2.COLOR_BGR2HSV)
        self.region_gray = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2GRAY)
        
        region_path = os.path.join(self.output_dir, f"{region_config['name']}_region.png")
        self.region.save(region_path)
        print(f"Saved region to {region_path}")
        print(f"Region size: {self.region.size}")
        
    def detect_grid_lines(self):
        """Detect the black grid lines that form plot boundaries."""
        print("\nDetecting grid lines...")
        
        _, binary = cv2.threshold(self.region_gray, 80, 255, cv2.THRESH_BINARY_INV)
        edges = cv2.Canny(self.region_gray, 50, 150)
        combined = cv2.bitwise_or(binary, edges)
        
        kernel = np.ones((2, 2), np.uint8)
        combined = cv2.dilate(combined, kernel, iterations=1)
        
        return combined
    
    def classify_region_by_color(self, mask):
        """Classify a region based on its dominant color."""
        region_hsv = self.region_hsv.copy()
        region_hsv[mask == 0] = 0
        
        h_values = region_hsv[:, :, 0][mask > 0]
        s_values = region_hsv[:, :, 1][mask > 0]
        v_values = region_hsv[:, :, 2][mask > 0]
        
        if len(h_values) == 0:
            return 'unknown', (0, 0, 0)
        
        avg_h = np.mean(h_values)
        avg_s = np.mean(s_values)
        avg_v = np.mean(v_values)
        
        region_rgb = self.region_np.copy()
        r_values = region_rgb[:, :, 0][mask > 0]
        g_values = region_rgb[:, :, 1][mask > 0]
        b_values = region_rgb[:, :, 2][mask > 0]
        avg_rgb = (int(np.mean(r_values)), int(np.mean(g_values)), int(np.mean(b_values)))
        
        if avg_s < 25 and 150 < avg_v < 200:
            return 'road', avg_rgb
        
        if 35 < avg_h < 85 and avg_s > 40:
            return 'park', avg_rgb
        
        if 10 < avg_h < 30 and avg_s > 30 and avg_v > 180:
            return 'residential', avg_rgb
        
        if 15 < avg_h < 25 and avg_s > 60:
            return 'commercial', avg_rgb
        
        return 'unknown', avg_rgb
    
    def get_rotation_angle(self, contour):
        """Get the rotation angle of the main axis of a contour."""
        if len(contour) < 5:
            return 0
        
        try:
            rect = cv2.minAreaRect(contour)
            angle = rect[2]
            
            # Normalize angle to be close to 0 or 90
            if angle < -45:
                angle = 90 + angle
            elif angle > 45:
                angle = angle - 90
                
            return angle
        except:
            return 0
    
    def crop_full_res_polygon(self, contour, padding=10):
        """Crop the polygon region from the FULL resolution image."""
        x, y, w, h = cv2.boundingRect(contour)
        
        # Convert to full image coordinates
        full_x = self.region_config['x1'] + x - padding
        full_y = self.region_config['y1'] + y - padding
        full_w = w + 2 * padding
        full_h = h + 2 * padding
        
        # Clamp to image bounds
        full_x = max(0, full_x)
        full_y = max(0, full_y)
        
        # Crop from full image
        crop = self.full_image.crop((full_x, full_y, full_x + full_w, full_y + full_h))
        return np.array(crop)
    
    def preprocess_for_ocr(self, roi, angle=0):
        """Advanced preprocessing for OCR."""
        if roi.size == 0 or roi.shape[0] < 10 or roi.shape[1] < 10:
            return None
        
        # Convert to grayscale if needed
        if len(roi.shape) == 3:
            gray = cv2.cvtColor(roi, cv2.COLOR_RGB2GRAY)
        else:
            gray = roi.copy()
        
        # Upscale for better OCR
        scale = max(2, min(5, 150 // min(gray.shape[:2])))
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        # Rotate if needed
        if abs(angle) > 2:
            center = (gray.shape[1] // 2, gray.shape[0] // 2)
            M = cv2.getRotationMatrix2D(center, -angle, 1.0)
            gray = cv2.warpAffine(gray, M, (gray.shape[1], gray.shape[0]), 
                                  flags=cv2.INTER_CUBIC, borderValue=255)
        
        # CLAHE for contrast enhancement
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        
        # Bilateral filter to reduce noise while preserving edges
        denoised = cv2.bilateralFilter(enhanced, 9, 75, 75)
        
        # Adaptive thresholding
        binary = cv2.adaptiveThreshold(
            denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        
        # Morphological operations to clean up
        kernel = np.ones((2, 2), np.uint8)
        binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel)
        
        return binary
    
    def ocr_with_multiple_passes(self, roi, angle=0, debug_name=None):
        """Try multiple OCR configurations to get the best result."""
        
        # Preprocess
        processed = self.preprocess_for_ocr(roi, angle)
        if processed is None:
            return None, 0.0
        
        # Also try inverted
        inverted = cv2.bitwise_not(processed)
        
        # OCR configurations to try
        configs = [
            '--psm 7 -c tessedit_char_whitelist=0123456789',  # Single line
            '--psm 8 -c tessedit_char_whitelist=0123456789',  # Single word
            '--psm 6 -c tessedit_char_whitelist=0123456789',  # Block
            '--psm 13 -c tessedit_char_whitelist=0123456789', # Raw line
        ]
        
        best_number = None
        best_conf = 0
        
        for img in [processed, inverted]:
            for config in configs:
                try:
                    # Get detailed output
                    data = pytesseract.image_to_data(
                        Image.fromarray(img),
                        config=config,
                        output_type=pytesseract.Output.DICT
                    )
                    
                    for i, text in enumerate(data['text']):
                        conf = int(data['conf'][i])
                        text = text.strip()
                        
                        if conf > 20 and text:
                            # Find all digit sequences
                            numbers = re.findall(r'\d{1,4}', text)
                            for num in numbers:
                                num_int = int(num)
                                # Valid plot numbers are typically 1-2000
                                if 1 <= num_int <= 2000 and conf > best_conf:
                                    best_number = num
                                    best_conf = conf
                except Exception as e:
                    continue
        
        return best_number, best_conf
    
    def segment_plots(self):
        """Segment individual plots using connected components."""
        print("\nSegmenting plots...")
        
        grid = self.detect_grid_lines()
        inverted = cv2.bitwise_not(grid)
        
        kernel = np.ones((3, 3), np.uint8)
        inverted = cv2.erode(inverted, kernel, iterations=1)
        
        num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(inverted, connectivity=8)
        
        print(f"Found {num_labels - 1} connected components")
        
        min_area = 500
        max_area = 100000
        
        filtered_regions = []
        
        for i in range(1, num_labels):
            area = stats[i, cv2.CC_STAT_AREA]
            x = stats[i, cv2.CC_STAT_LEFT]
            y = stats[i, cv2.CC_STAT_TOP]
            w = stats[i, cv2.CC_STAT_WIDTH]
            h = stats[i, cv2.CC_STAT_HEIGHT]
            
            if min_area < area < max_area:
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
                            angle = self.get_rotation_angle(contour)
                            filtered_regions.append({
                                'label': i,
                                'area': area,
                                'bbox': (x, y, w, h),
                                'centroid': (int(centroids[i][0]), int(centroids[i][1])),
                                'contour': contour,
                                'approx': approx,
                                'mask': mask,
                                'angle': angle
                            })
        
        print(f"Filtered to {len(filtered_regions)} valid regions")
        self.stats['total_contours'] = len(filtered_regions)
        
        return filtered_regions, labels
    
    def infer_missing_numbers(self):
        """Use neighbor sequence inference to fill gaps in plot numbers."""
        print("\nInferring missing plot numbers...")
        
        # Group plots by approximate row (similar y-coordinate)
        rows = defaultdict(list)
        for i, plot in enumerate(self.plots):
            cy = plot['centroid_px'][1]
            row_key = cy // 50  # Group by 50-pixel bands
            rows[row_key].append((i, plot))
        
        inferred_count = 0
        
        for row_key, row_plots in rows.items():
            # Sort by x-coordinate
            row_plots.sort(key=lambda x: x[1]['centroid_px'][0])
            
            # Find sequences
            known = [(i, int(p['plot_no'])) for i, p in row_plots if p['plot_no'] and p['plot_no'].isdigit()]
            
            if len(known) >= 2:
                # Check if numbers are sequential
                for j in range(len(known) - 1):
                    idx1, num1 = known[j]
                    idx2, num2 = known[j + 1]
                    
                    diff = num2 - num1
                    
                    # If sequential or close to sequential
                    if 1 <= diff <= 10:
                        # Find plots between these two
                        for idx, plot in row_plots:
                            if plot['plot_no'] is None:
                                cx = plot['centroid_px'][0]
                                cx1 = self.plots[idx1]['centroid_px'][0]
                                cx2 = self.plots[idx2]['centroid_px'][0]
                                
                                if cx1 < cx < cx2:
                                    # Interpolate
                                    ratio = (cx - cx1) / (cx2 - cx1)
                                    inferred_num = int(num1 + ratio * diff)
                                    
                                    if num1 < inferred_num < num2:
                                        self.plots[idx]['plot_no'] = str(inferred_num)
                                        self.plots[idx]['inferred'] = True
                                        self.plots[idx]['confidence'] = 70  # Mark as inferred
                                        self.plots[idx]['needs_review'] = True
                                        inferred_count += 1
        
        print(f"Inferred {inferred_count} plot numbers")
        self.stats['inferred'] = inferred_count
        return inferred_count
    
    def extract_all(self):
        """Main extraction pipeline."""
        
        self.load_full_image()
        self.load_region(self.region_config)
        
        regions, labels = self.segment_plots()
        
        print(f"\nProcessing {len(regions)} regions with enhanced OCR...")
        
        for i, region_data in enumerate(regions):
            if i % 25 == 0:
                print(f"  Processing region {i}/{len(regions)}...")
            
            plot_type, avg_color = self.classify_region_by_color(region_data['mask'])
            
            if plot_type == 'road':
                self.roads.append(region_data)
                continue
            
            # Get full-resolution crop
            full_res_crop = self.crop_full_res_polygon(region_data['contour'])
            
            # OCR with rotation correction
            angle = region_data['angle']
            plot_no, confidence = self.ocr_with_multiple_passes(full_res_crop, angle)
            
            pts = region_data['approx'].reshape(-1, 2).tolist()
            
            area_px = region_data['area']
            area_sqft = area_px / (PIXELS_PER_FOOT ** 2)
            
            item = {
                'id': len(self.plots) if plot_type != 'park' else f"park_{len(self.parks)}",
                'plot_no': plot_no,
                'type': plot_type,
                'confidence': confidence,
                'needs_review': confidence < 60 or plot_no is None,
                'inferred': False,
                'area_px': int(area_px),
                'area_sqft_approx': round(area_sqft, 1),
                'polygon_px': pts,
                'centroid_px': list(region_data['centroid']),
                'color_rgb': avg_color,
                'rotation_angle': angle
            }
            
            if plot_type == 'park':
                self.parks.append(item)
            else:
                self.plots.append(item)
                
                if plot_no:
                    self.stats['ocr_success'] += 1
                    if confidence >= 60:
                        self.stats['high_confidence'] += 1
                else:
                    self.stats['ocr_failed'] += 1
        
        # Apply neighbor inference
        self.infer_missing_numbers()
        
        # Recalculate stats
        total_identified = sum(1 for p in self.plots if p['plot_no'] is not None)
        
        print(f"\nExtraction complete:")
        print(f"  Plots detected: {len(self.plots)}")
        print(f"  Parks detected: {len(self.parks)}")
        print(f"  Roads detected: {len(self.roads)}")
        print(f"  OCR success: {self.stats['ocr_success']}")
        print(f"  Inferred: {self.stats['inferred']}")
        print(f"  Total identified: {total_identified} ({total_identified/len(self.plots)*100:.1f}%)")
        print(f"  High confidence: {self.stats['high_confidence']}")
        print(f"  Need review: {len(self.plots) - total_identified}")
        
    def visualize_results(self):
        """Create visualization."""
        vis = self.region_np.copy()
        
        for plot in self.plots:
            pts = np.array(plot['polygon_px'], dtype=np.int32)
            
            if plot['plot_no']:
                if plot.get('inferred'):
                    color = (255, 165, 0)  # Orange for inferred
                elif plot['confidence'] >= 60:
                    color = (0, 255, 0)  # Green for high confidence
                else:
                    color = (255, 255, 0)  # Yellow for low confidence
            else:
                color = (255, 0, 0)  # Red for no OCR
            
            cv2.polylines(vis, [pts], True, color, 2)
            
            cx, cy = plot['centroid_px']
            label = plot['plot_no'] or '?'
            cv2.putText(vis, str(label), (cx - 12, cy + 4), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 0), 1)
        
        for park in self.parks:
            pts = np.array(park['polygon_px'], dtype=np.int32)
            cv2.polylines(vis, [pts], True, (0, 180, 0), 3)
        
        vis_path = os.path.join(self.output_dir, "visualization_v4.png")
        cv2.imwrite(vis_path, cv2.cvtColor(vis, cv2.COLOR_RGB2BGR))
        print(f"\nSaved visualization to {vis_path}")
        
    def to_geojson(self):
        """Convert to GeoJSON."""
        features = []
        
        for plot in self.plots:
            coords = [list(c) for c in plot['polygon_px']]
            if len(coords) < 3:
                continue
            coords.append(coords[0])
            
            feature = {
                'type': 'Feature',
                'geometry': {
                    'type': 'Polygon',
                    'coordinates': [coords]
                },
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
            }
            features.append(feature)
        
        for park in self.parks:
            coords = [list(c) for c in park['polygon_px']]
            if len(coords) < 3:
                continue
            coords.append(coords[0])
            
            feature = {
                'type': 'Feature',
                'geometry': {
                    'type': 'Polygon',
                    'coordinates': [coords]
                },
                'properties': {
                    'id': park['id'],
                    'type': 'park',
                    'name': f"Park {park['id'].split('_')[1] if '_' in str(park['id']) else park['id']}",
                    'centroid': park['centroid_px']
                }
            }
            features.append(feature)
        
        total_plots = len(self.plots)
        total_identified = sum(1 for p in self.plots if p['plot_no'] is not None)
        
        geojson = {
            'type': 'FeatureCollection',
            'metadata': {
                'block': self.region_config['name'],
                'description': self.region_config['description'],
                'coordinate_system': 'pixel',
                'scale': {
                    'pixels_per_foot': PIXELS_PER_FOOT,
                    'reference': "30' street width measurement"
                },
                'region_bounds': {
                    'x1': self.region_config['x1'],
                    'y1': self.region_config['y1'],
                    'x2': self.region_config['x2'],
                    'y2': self.region_config['y2'],
                    'width': self.region_config['x2'] - self.region_config['x1'],
                    'height': self.region_config['y2'] - self.region_config['y1']
                },
                'stats': {
                    'total_plots': total_plots,
                    'total_parks': len(self.parks),
                    'ocr_success': self.stats['ocr_success'],
                    'inferred': self.stats['inferred'],
                    'total_identified': total_identified,
                    'identification_rate': round(total_identified / total_plots * 100, 1) if total_plots > 0 else 0,
                    'high_confidence': self.stats['high_confidence'],
                    'needs_review': total_plots - total_identified
                }
            },
            'features': features
        }
        
        return geojson
    
    def save_geojson(self, filename='plots_v4.geojson'):
        """Save results."""
        geojson = self.to_geojson()
        
        output_path = os.path.join(self.output_dir, filename)
        with open(output_path, 'w') as f:
            json.dump(geojson, f, indent=2)
        
        print(f"Saved GeoJSON to {output_path}")
        return output_path


def main():
    image_path = "/agent/repos/union-town-map/data/master-plan.jpg"
    output_dir = "/agent/repos/union-town-map/data/geojson"
    
    os.makedirs(output_dir, exist_ok=True)
    
    extractor = EnhancedPlotExtractor(image_path, output_dir)
    extractor.region_config = BLOCK_REGION
    extractor.extract_all()
    extractor.visualize_results()
    extractor.save_geojson('block_c_plots_v4.geojson')
    
    total_plots = len(extractor.plots)
    total_identified = sum(1 for p in extractor.plots if p['plot_no'] is not None)
    
    print("\n" + "="*60)
    print("EXTRACTION REPORT - V4 (Enhanced OCR)")
    print("="*60)
    print(f"Block: {BLOCK_REGION['name']}")
    print(f"Total plots detected: {total_plots}")
    print(f"OCR successful: {extractor.stats['ocr_success']}")
    print(f"Inferred from neighbors: {extractor.stats['inferred']}")
    print(f"Total identified: {total_identified} ({total_identified/total_plots*100:.1f}%)")
    print(f"High confidence (>=60%): {extractor.stats['high_confidence']}")
    print(f"Parks detected: {len(extractor.parks)}")
    print("="*60)


if __name__ == "__main__":
    main()
