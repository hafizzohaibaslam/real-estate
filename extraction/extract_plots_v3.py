#!/usr/bin/env python3
"""
Plot extraction using watershed segmentation from black outlines.
The key insight: plots are bounded by black lines forming a grid.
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

class WatershedPlotExtractor:
    def __init__(self, image_path, output_dir):
        self.image_path = image_path
        self.output_dir = output_dir
        self.plots = []
        self.parks = []
        self.roads = []
        self.stats = defaultdict(int)
        
    def load_region(self, region_config):
        """Load a specific region from the master plan."""
        print(f"Loading region: {region_config['name']}")
        self.region_config = region_config
        
        full_img = Image.open(self.image_path)
        print(f"Full image size: {full_img.size}")
        
        self.region = full_img.crop((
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
        
        cv2.imwrite(os.path.join(self.output_dir, "grid_lines.png"), combined)
        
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
        self.stats['raw_regions'] = num_labels - 1
        self.stats['filtered_regions'] = len(filtered_regions)
        
        return filtered_regions, labels
    
    def ocr_plot_number(self, region_data):
        """Extract plot number from a region using OCR."""
        x, y, w, h = region_data['bbox']
        
        pad = 2
        x1 = max(0, x - pad)
        y1 = max(0, y - pad)
        x2 = min(self.region_np.shape[1], x + w + pad)
        y2 = min(self.region_np.shape[0], y + h + pad)
        
        roi = self.region_np[y1:y2, x1:x2].copy()
        
        if roi.size == 0 or roi.shape[0] < 15 or roi.shape[1] < 15:
            return None, 0.0
        
        scale = max(2, min(4, 80 // min(roi.shape[:2])))
        roi_large = cv2.resize(roi, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        roi_gray = cv2.cvtColor(roi_large, cv2.COLOR_RGB2GRAY)
        
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        roi_enhanced = clahe.apply(roi_gray)
        
        _, roi_binary = cv2.threshold(roi_enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        config = '--psm 6 -c tessedit_char_whitelist=0123456789'
        
        best_number = None
        best_conf = 0
        
        for img in [roi_binary, cv2.bitwise_not(roi_binary)]:
            try:
                data = pytesseract.image_to_data(
                    Image.fromarray(img),
                    config=config,
                    output_type=pytesseract.Output.DICT
                )
                
                for i, text in enumerate(data['text']):
                    conf = int(data['conf'][i])
                    text = text.strip()
                    
                    if conf > 20 and text:
                        numbers = re.findall(r'\d{1,4}', text)
                        for num in numbers:
                            if 1 <= int(num) <= 2000 and conf > best_conf:
                                best_number = num
                                best_conf = conf
            except Exception as e:
                pass
        
        return best_number, best_conf
    
    def extract_all(self):
        """Main extraction pipeline."""
        regions, labels = self.segment_plots()
        
        print(f"\nClassifying and OCR'ing {len(regions)} regions...")
        
        for i, region_data in enumerate(regions):
            if i % 50 == 0:
                print(f"  Processing region {i}/{len(regions)}...")
            
            plot_type, avg_color = self.classify_region_by_color(region_data['mask'])
            
            if plot_type == 'road':
                self.roads.append(region_data)
                continue
            
            plot_no, confidence = self.ocr_plot_number(region_data)
            
            pts = region_data['approx'].reshape(-1, 2).tolist()
            
            area_px = region_data['area']
            area_sqft = area_px / (PIXELS_PER_FOOT ** 2)
            
            item = {
                'id': len(self.plots) if plot_type != 'park' else f"park_{len(self.parks)}",
                'plot_no': plot_no,
                'type': plot_type,
                'confidence': confidence,
                'needs_review': confidence < 50 or plot_no is None,
                'area_px': int(area_px),
                'area_sqft_approx': round(area_sqft, 1),
                'polygon_px': pts,
                'centroid_px': list(region_data['centroid']),
                'color_rgb': avg_color
            }
            
            if plot_type == 'park':
                self.parks.append(item)
            else:
                self.plots.append(item)
                
                if plot_no:
                    self.stats['ocr_success'] += 1
                    if confidence >= 50:
                        self.stats['high_confidence'] += 1
                else:
                    self.stats['ocr_failed'] += 1
        
        print(f"\nExtraction complete:")
        print(f"  Plots detected: {len(self.plots)}")
        print(f"  Parks detected: {len(self.parks)}")
        print(f"  Roads detected: {len(self.roads)}")
        print(f"  OCR success: {self.stats['ocr_success']}")
        print(f"  High confidence (>=50%): {self.stats['high_confidence']}")
        print(f"  OCR failed/needs review: {self.stats['ocr_failed']}")
        
    def visualize_results(self):
        """Create visualization."""
        vis = self.region_np.copy()
        
        for plot in self.plots:
            pts = np.array(plot['polygon_px'], dtype=np.int32)
            
            if plot['type'] == 'residential':
                color = (100, 200, 255)
            elif plot['type'] == 'commercial':
                color = (255, 150, 100)
            else:
                color = (200, 200, 200)
            
            line_color = (0, 200, 0) if not plot['needs_review'] else (200, 0, 0)
            cv2.polylines(vis, [pts], True, line_color, 2)
            
            cx, cy = plot['centroid_px']
            label = plot['plot_no'] or '?'
            cv2.putText(vis, str(label), (cx - 12, cy + 4), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 0), 1)
        
        for park in self.parks:
            pts = np.array(park['polygon_px'], dtype=np.int32)
            cv2.polylines(vis, [pts], True, (0, 180, 0), 3)
        
        vis_path = os.path.join(self.output_dir, "visualization_v3.png")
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
        ocr_rate = (self.stats['ocr_success'] / total_plots * 100) if total_plots > 0 else 0
        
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
                    'ocr_success_rate': round(ocr_rate, 1),
                    'high_confidence': self.stats['high_confidence'],
                    'needs_review': self.stats['ocr_failed']
                }
            },
            'features': features
        }
        
        return geojson
    
    def save_geojson(self, filename='plots_v3.geojson'):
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
    
    extractor = WatershedPlotExtractor(image_path, output_dir)
    extractor.load_region(BLOCK_REGION)
    extractor.extract_all()
    extractor.visualize_results()
    extractor.save_geojson('block_c_plots_v3.geojson')
    
    print("\n" + "="*60)
    print("EXTRACTION REPORT - V3 (Watershed)")
    print("="*60)
    print(f"Block: {BLOCK_REGION['name']}")
    print(f"Region: ({BLOCK_REGION['x1']}, {BLOCK_REGION['y1']}) to ({BLOCK_REGION['x2']}, {BLOCK_REGION['y2']})")
    print(f"Total plots detected: {len(extractor.plots)}")
    if extractor.plots:
        print(f"OCR successful: {extractor.stats['ocr_success']} ({extractor.stats['ocr_success']/len(extractor.plots)*100:.1f}%)")
        print(f"High confidence: {extractor.stats['high_confidence']}")
        print(f"Needs review: {extractor.stats['ocr_failed']}")
    print(f"Parks detected: {len(extractor.parks)}")
    print(f"Roads detected: {len(extractor.roads)}")
    print("="*60)


if __name__ == "__main__":
    main()
