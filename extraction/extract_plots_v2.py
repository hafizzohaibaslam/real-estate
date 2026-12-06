#!/usr/bin/env python3
"""
Improved plot extraction with better OCR and cleaner contour detection.
Uses flood fill to identify connected plot regions.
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

RESIDENTIAL_COLOR = {
    'lower_hsv': np.array([10, 20, 200]),
    'upper_hsv': np.array([35, 120, 255]),
    'name': 'residential'
}

PARK_COLOR = {
    'lower_hsv': np.array([30, 30, 80]),
    'upper_hsv': np.array([90, 255, 200]),
    'name': 'park'
}

class ImprovedPlotExtractor:
    def __init__(self, image_path, output_dir):
        self.image_path = image_path
        self.output_dir = output_dir
        self.plots = []
        self.parks = []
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
        
    def segment_by_color(self):
        """Segment residential plots by their distinctive peach color."""
        print("\nSegmenting by color...")
        
        residential_mask = cv2.inRange(
            self.region_hsv,
            RESIDENTIAL_COLOR['lower_hsv'],
            RESIDENTIAL_COLOR['upper_hsv']
        )
        
        park_mask = cv2.inRange(
            self.region_hsv,
            PARK_COLOR['lower_hsv'],
            PARK_COLOR['upper_hsv']
        )
        
        kernel = np.ones((3, 3), np.uint8)
        residential_mask = cv2.morphologyEx(residential_mask, cv2.MORPH_CLOSE, kernel)
        residential_mask = cv2.morphologyEx(residential_mask, cv2.MORPH_OPEN, kernel)
        
        park_mask = cv2.morphologyEx(park_mask, cv2.MORPH_CLOSE, kernel)
        
        cv2.imwrite(os.path.join(self.output_dir, "residential_mask.png"), residential_mask)
        cv2.imwrite(os.path.join(self.output_dir, "park_mask.png"), park_mask)
        
        return residential_mask, park_mask
    
    def find_plot_contours(self, mask, min_area=1000, max_area=50000):
        """Find contours from a binary mask and filter by area."""
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        filtered = []
        for contour in contours:
            area = cv2.contourArea(contour)
            if min_area < area < max_area:
                perimeter = cv2.arcLength(contour, True)
                epsilon = 0.015 * perimeter
                approx = cv2.approxPolyDP(contour, epsilon, True)
                
                if len(approx) >= 4:
                    x, y, w, h = cv2.boundingRect(contour)
                    aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 10
                    if aspect < 5:
                        filtered.append({
                            'contour': contour,
                            'approx': approx,
                            'area': area,
                            'bbox': (x, y, w, h)
                        })
        
        print(f"Found {len(filtered)} contours (from {len(contours)} total)")
        return filtered
    
    def detect_black_outlines(self):
        """Detect plot boundaries using black outline detection."""
        print("\nDetecting plot outlines...")
        
        lower_black = np.array([0, 0, 0])
        upper_black = np.array([180, 255, 60])
        black_mask = cv2.inRange(self.region_hsv, lower_black, upper_black)
        
        kernel = np.ones((2, 2), np.uint8)
        black_mask = cv2.morphologyEx(black_mask, cv2.MORPH_CLOSE, kernel)
        
        cv2.imwrite(os.path.join(self.output_dir, "black_outlines.png"), black_mask)
        
        inverted = cv2.bitwise_not(black_mask)
        
        kernel_large = np.ones((5, 5), np.uint8)
        inverted = cv2.morphologyEx(inverted, cv2.MORPH_OPEN, kernel_large)
        
        cv2.imwrite(os.path.join(self.output_dir, "inverted_outlines.png"), inverted)
        
        return inverted
    
    def ocr_region(self, roi, debug_name=None):
        """Perform OCR on a region to extract plot number."""
        if roi.size == 0 or roi.shape[0] < 10 or roi.shape[1] < 10:
            return None, 0.0
        
        scale = max(1, min(4, 100 // min(roi.shape[:2])))
        roi_large = cv2.resize(roi, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        if len(roi_large.shape) == 3:
            roi_gray = cv2.cvtColor(roi_large, cv2.COLOR_RGB2GRAY)
        else:
            roi_gray = roi_large
        
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        roi_enhanced = clahe.apply(roi_gray)
        
        _, roi_thresh = cv2.threshold(roi_enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        roi_inverted = cv2.bitwise_not(roi_thresh)
        
        config = '--psm 7 -c tessedit_char_whitelist=0123456789'
        
        best_text = None
        best_conf = 0
        
        for img in [roi_thresh, roi_inverted]:
            try:
                data = pytesseract.image_to_data(
                    Image.fromarray(img), 
                    config=config, 
                    output_type=pytesseract.Output.DICT
                )
                
                for i, text in enumerate(data['text']):
                    conf = int(data['conf'][i])
                    if conf > 0 and text.strip():
                        numbers = re.findall(r'\d+', text)
                        if numbers and conf > best_conf:
                            best_text = numbers[0]
                            best_conf = conf
            except:
                pass
        
        return best_text, best_conf
    
    def extract_all(self):
        """Main extraction pipeline."""
        
        outline_mask = self.detect_black_outlines()
        
        residential_mask, park_mask = self.segment_by_color()
        
        combined_residential = cv2.bitwise_and(outline_mask, residential_mask)
        
        kernel = np.ones((3, 3), np.uint8)
        combined_residential = cv2.morphologyEx(combined_residential, cv2.MORPH_CLOSE, kernel, iterations=2)
        combined_residential = cv2.morphologyEx(combined_residential, cv2.MORPH_OPEN, kernel)
        
        cv2.imwrite(os.path.join(self.output_dir, "combined_mask.png"), combined_residential)
        
        plot_contours = self.find_plot_contours(combined_residential, min_area=800, max_area=80000)
        park_contours = self.find_plot_contours(park_mask, min_area=2000, max_area=200000)
        
        self.stats['total_contours'] = len(plot_contours)
        
        print(f"\nProcessing {len(plot_contours)} plot contours...")
        
        for i, contour_data in enumerate(plot_contours):
            x, y, w, h = contour_data['bbox']
            
            center_x = x + w // 4
            center_y = y + h // 4
            center_w = w // 2
            center_h = h // 2
            
            center_x = max(0, center_x)
            center_y = max(0, center_y)
            
            roi = self.region_np[center_y:center_y+center_h, center_x:center_x+center_w]
            
            plot_no, confidence = self.ocr_region(roi)
            
            pts = contour_data['approx'].reshape(-1, 2).tolist()
            
            area_px = contour_data['area']
            area_sqft = area_px / (PIXELS_PER_FOOT ** 2)
            
            M = cv2.moments(contour_data['contour'])
            cx = int(M['m10'] / M['m00']) if M['m00'] != 0 else x + w // 2
            cy = int(M['m01'] / M['m00']) if M['m00'] != 0 else y + h // 2
            
            plot = {
                'id': i,
                'plot_no': plot_no,
                'type': 'residential',
                'confidence': confidence,
                'needs_review': confidence < 60 or plot_no is None,
                'area_px': area_px,
                'area_sqft_approx': round(area_sqft, 1),
                'polygon_px': pts,
                'centroid_px': [cx, cy],
                'bbox': contour_data['bbox']
            }
            
            self.plots.append(plot)
            
            if plot_no:
                self.stats['ocr_success'] += 1
                if confidence >= 60:
                    self.stats['high_confidence'] += 1
                else:
                    self.stats['medium_confidence'] += 1
            else:
                self.stats['ocr_failed'] += 1
        
        for i, contour_data in enumerate(park_contours):
            pts = contour_data['approx'].reshape(-1, 2).tolist()
            M = cv2.moments(contour_data['contour'])
            cx = int(M['m10'] / M['m00']) if M['m00'] != 0 else 0
            cy = int(M['m01'] / M['m00']) if M['m00'] != 0 else 0
            
            self.parks.append({
                'id': i,
                'type': 'park',
                'polygon_px': pts,
                'centroid_px': [cx, cy],
                'area_px': contour_data['area']
            })
        
        print(f"\nExtraction complete:")
        print(f"  Plots detected: {len(self.plots)}")
        print(f"  Parks detected: {len(self.parks)}")
        print(f"  OCR success: {self.stats['ocr_success']}")
        print(f"  High confidence (>=60%): {self.stats['high_confidence']}")
        print(f"  Medium confidence: {self.stats['medium_confidence']}")
        print(f"  OCR failed: {self.stats['ocr_failed']}")
        
    def visualize_results(self):
        """Create visualization of detected plots."""
        vis = self.region_np.copy()
        
        for plot in self.plots:
            pts = np.array(plot['polygon_px'], dtype=np.int32)
            
            if plot['needs_review']:
                color = (255, 100, 100)
            else:
                color = (100, 255, 100)
            
            cv2.polylines(vis, [pts], True, color, 2)
            
            cx, cy = plot['centroid_px']
            label = plot['plot_no'] or '?'
            cv2.putText(vis, str(label), (cx - 15, cy + 5), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 0), 1)
        
        for park in self.parks:
            pts = np.array(park['polygon_px'], dtype=np.int32)
            cv2.polylines(vis, [pts], True, (0, 180, 0), 3)
        
        vis_path = os.path.join(self.output_dir, "visualization_v2.png")
        cv2.imwrite(vis_path, cv2.cvtColor(vis, cv2.COLOR_RGB2BGR))
        print(f"\nSaved visualization to {vis_path}")
        
    def to_geojson(self):
        """Convert to GeoJSON with pixel coordinates."""
        features = []
        
        for plot in self.plots:
            coords = plot['polygon_px'].copy()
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
            coords = park['polygon_px'].copy()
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
                    'id': f"park_{park['id']}",
                    'type': 'park',
                    'name': f"Park {park['id'] + 1}",
                    'centroid': park['centroid_px']
                }
            }
            features.append(feature)
        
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
                    'total_plots': len(self.plots),
                    'total_parks': len(self.parks),
                    'ocr_success': self.stats['ocr_success'],
                    'ocr_success_rate': round(self.stats['ocr_success'] / len(self.plots) * 100, 1) if self.plots else 0,
                    'high_confidence': self.stats['high_confidence'],
                    'needs_review': len([p for p in self.plots if p['needs_review']])
                }
            },
            'features': features
        }
        
        return geojson
    
    def save_geojson(self, filename='plots_v2.geojson'):
        """Save results to GeoJSON."""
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
    
    extractor = ImprovedPlotExtractor(image_path, output_dir)
    extractor.load_region(BLOCK_REGION)
    extractor.extract_all()
    extractor.visualize_results()
    extractor.save_geojson('block_c_plots_v2.geojson')
    
    print("\n" + "="*60)
    print("EXTRACTION REPORT - V2")
    print("="*60)
    print(f"Block: {BLOCK_REGION['name']}")
    print(f"Region: ({BLOCK_REGION['x1']}, {BLOCK_REGION['y1']}) to ({BLOCK_REGION['x2']}, {BLOCK_REGION['y2']})")
    print(f"Total plots detected: {len(extractor.plots)}")
    print(f"OCR successful: {extractor.stats['ocr_success']} ({extractor.stats['ocr_success']/len(extractor.plots)*100:.1f}%)")
    print(f"High confidence: {extractor.stats['high_confidence']}")
    print(f"Needs review: {len([p for p in extractor.plots if p['needs_review']])}")
    print(f"Parks detected: {len(extractor.parks)}")
    print("="*60)


if __name__ == "__main__":
    main()
