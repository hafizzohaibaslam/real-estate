#!/usr/bin/env python3
"""
Extract plot polygons and OCR plot numbers from the master plan.
Target: Block C area (CKC) - approximately x:5600-7600, y:2800-4200
"""
import cv2
import numpy as np
from PIL import Image
import pytesseract
import json
import os
from shapely.geometry import Polygon, mapping
from shapely.ops import unary_union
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

COLOR_RANGES = {
    'residential': {
        'lower': np.array([10, 30, 200]),
        'upper': np.array([30, 100, 255]),
        'rgb_approx': (255, 224, 180)
    },
    'commercial': {
        'lower': np.array([15, 60, 200]),
        'upper': np.array([25, 150, 255]),
        'rgb_approx': (255, 200, 150)
    },
    'park': {
        'lower': np.array([35, 40, 100]),
        'upper': np.array([85, 255, 255]),
        'rgb_approx': (100, 180, 100)
    },
    'road': {
        'lower': np.array([0, 0, 140]),
        'upper': np.array([180, 30, 200]),
        'rgb_approx': (167, 167, 165)
    }
}

PIXELS_PER_FOOT = 5.5

class PlotExtractor:
    def __init__(self, image_path, output_dir):
        self.image_path = image_path
        self.output_dir = output_dir
        self.full_image = None
        self.region = None
        self.region_hsv = None
        self.plots = []
        self.roads = []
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
        if self.region_np.shape[2] == 4:
            self.region_np = self.region_np[:, :, :3]
        
        self.region_bgr = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2BGR)
        self.region_hsv = cv2.cvtColor(self.region_bgr, cv2.COLOR_BGR2HSV)
        self.region_gray = cv2.cvtColor(self.region_np, cv2.COLOR_RGB2GRAY)
        
        region_path = os.path.join(self.output_dir, f"{region_config['name']}_region.png")
        self.region.save(region_path)
        print(f"Saved region to {region_path}")
        print(f"Region size: {self.region.size}")
        
        return self.region_np
    
    def detect_plots_by_contours(self):
        """Detect plot boundaries using edge detection and contours."""
        print("\nDetecting plots by contours...")
        
        edges = cv2.Canny(self.region_gray, 30, 100)
        
        kernel = np.ones((2, 2), np.uint8)
        edges = cv2.dilate(edges, kernel, iterations=1)
        edges = cv2.erode(edges, kernel, iterations=1)
        
        contours, hierarchy = cv2.findContours(
            edges, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE
        )
        
        edge_path = os.path.join(self.output_dir, "edges.png")
        cv2.imwrite(edge_path, edges)
        print(f"Saved edge detection to {edge_path}")
        
        min_area = 500
        max_area = 100000
        
        filtered_contours = []
        for i, contour in enumerate(contours):
            area = cv2.contourArea(contour)
            if min_area < area < max_area:
                perimeter = cv2.arcLength(contour, True)
                if perimeter > 0:
                    circularity = 4 * np.pi * area / (perimeter ** 2)
                    if circularity < 0.9:
                        epsilon = 0.02 * perimeter
                        approx = cv2.approxPolyDP(contour, epsilon, True)
                        if len(approx) >= 4:
                            filtered_contours.append({
                                'contour': contour,
                                'approx': approx,
                                'area': area,
                                'index': i
                            })
        
        print(f"Found {len(filtered_contours)} potential plot contours")
        self.stats['raw_contours'] = len(contours)
        self.stats['filtered_contours'] = len(filtered_contours)
        
        return filtered_contours
    
    def classify_plot_type(self, contour_data):
        """Classify a plot by its dominant color."""
        mask = np.zeros(self.region_hsv.shape[:2], dtype=np.uint8)
        cv2.drawContours(mask, [contour_data['contour']], -1, 255, -1)
        
        for plot_type, color_range in COLOR_RANGES.items():
            type_mask = cv2.inRange(
                self.region_hsv, 
                color_range['lower'], 
                color_range['upper']
            )
            overlap = cv2.bitwise_and(mask, type_mask)
            overlap_ratio = np.sum(overlap > 0) / np.sum(mask > 0) if np.sum(mask > 0) > 0 else 0
            
            if overlap_ratio > 0.3:
                return plot_type
        
        return 'unknown'
    
    def ocr_plot_number(self, contour_data):
        """Extract plot number using OCR."""
        x, y, w, h = cv2.boundingRect(contour_data['contour'])
        
        padding = 5
        x1 = max(0, x - padding)
        y1 = max(0, y - padding)
        x2 = min(self.region_np.shape[1], x + w + padding)
        y2 = min(self.region_np.shape[0], y + h + padding)
        
        roi = self.region_np[y1:y2, x1:x2]
        
        if roi.size == 0:
            return None, 0.0
        
        scale = 3
        roi_large = cv2.resize(roi, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        
        roi_gray = cv2.cvtColor(roi_large, cv2.COLOR_RGB2GRAY)
        
        _, roi_thresh = cv2.threshold(roi_gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        roi_pil = Image.fromarray(roi_thresh)
        
        config = '--psm 6 -c tessedit_char_whitelist=0123456789'
        try:
            text = pytesseract.image_to_string(roi_pil, config=config).strip()
            data = pytesseract.image_to_data(roi_pil, config=config, output_type=pytesseract.Output.DICT)
            
            confidences = [int(c) for c in data['conf'] if int(c) > 0]
            avg_conf = sum(confidences) / len(confidences) if confidences else 0
            
            numbers = re.findall(r'\d+', text)
            if numbers:
                plot_no = numbers[0]
                return plot_no, avg_conf
        except Exception as e:
            pass
        
        return None, 0.0
    
    def extract_all(self):
        """Main extraction pipeline."""
        contours = self.detect_plots_by_contours()
        
        print("\nClassifying and OCR'ing plots...")
        
        for i, contour_data in enumerate(contours):
            plot_type = self.classify_plot_type(contour_data)
            
            if plot_type in ['park', 'road']:
                if plot_type == 'park':
                    self.parks.append(contour_data)
                else:
                    self.roads.append(contour_data)
                continue
            
            plot_no, confidence = self.ocr_plot_number(contour_data)
            
            pts = contour_data['approx'].reshape(-1, 2).tolist()
            
            area_px = contour_data['area']
            area_sqft = area_px / (PIXELS_PER_FOOT ** 2)
            
            plot = {
                'contour_index': i,
                'plot_no': plot_no,
                'type': plot_type,
                'confidence': confidence,
                'needs_review': confidence < 50 or plot_no is None,
                'area_px': area_px,
                'area_sqft_approx': round(area_sqft, 1),
                'polygon_px': pts,
                'centroid_px': cv2.moments(contour_data['contour'])
            }
            
            self.plots.append(plot)
            
            if plot_no:
                self.stats['ocr_success'] += 1
            else:
                self.stats['ocr_failed'] += 1
            
            if confidence >= 50:
                self.stats['high_confidence'] += 1
            else:
                self.stats['low_confidence'] += 1
        
        print(f"\nExtraction complete:")
        print(f"  Plots detected: {len(self.plots)}")
        print(f"  Parks detected: {len(self.parks)}")
        print(f"  Roads detected: {len(self.roads)}")
        print(f"  OCR success: {self.stats['ocr_success']}")
        print(f"  OCR failed: {self.stats['ocr_failed']}")
        print(f"  High confidence (>=50): {self.stats['high_confidence']}")
        print(f"  Low confidence (<50): {self.stats['low_confidence']}")
        
        return self.plots
    
    def visualize_results(self):
        """Create visualization of detected plots."""
        vis = self.region_np.copy()
        
        for plot in self.plots:
            pts = np.array(plot['polygon_px'], dtype=np.int32)
            
            if plot['type'] == 'residential':
                color = (255, 200, 100)
            elif plot['type'] == 'commercial':
                color = (255, 100, 100)
            else:
                color = (200, 200, 200)
            
            cv2.polylines(vis, [pts], True, color, 2)
            
            M = plot['centroid_px']
            if M['m00'] != 0:
                cx = int(M['m10'] / M['m00'])
                cy = int(M['m01'] / M['m00'])
                
                label = plot['plot_no'] or '?'
                font_color = (0, 255, 0) if not plot['needs_review'] else (0, 0, 255)
                cv2.putText(vis, str(label), (cx - 15, cy + 5), 
                           cv2.FONT_HERSHEY_SIMPLEX, 0.4, font_color, 1)
        
        for park in self.parks:
            cv2.drawContours(vis, [park['contour']], -1, (0, 255, 0), 2)
        
        vis_path = os.path.join(self.output_dir, "visualization.png")
        cv2.imwrite(vis_path, cv2.cvtColor(vis, cv2.COLOR_RGB2BGR))
        print(f"\nSaved visualization to {vis_path}")
        
        return vis
    
    def to_geojson(self):
        """Convert extracted data to GeoJSON."""
        features = []
        
        for plot in self.plots:
            coords = plot['polygon_px']
            if len(coords) < 4:
                continue
            
            coords.append(coords[0])
            
            feature = {
                'type': 'Feature',
                'geometry': {
                    'type': 'Polygon',
                    'coordinates': [coords]
                },
                'properties': {
                    'plot_no': plot['plot_no'],
                    'type': plot['type'],
                    'area_sqft_approx': plot['area_sqft_approx'],
                    'confidence': round(plot['confidence'], 1),
                    'needs_review': plot['needs_review'],
                    'status': 'available'
                }
            }
            features.append(feature)
        
        for i, park in enumerate(self.parks):
            coords = park['approx'].reshape(-1, 2).tolist()
            if len(coords) < 4:
                continue
            coords.append(coords[0])
            
            feature = {
                'type': 'Feature',
                'geometry': {
                    'type': 'Polygon',
                    'coordinates': [coords]
                },
                'properties': {
                    'type': 'park',
                    'name': f'Park_{i+1}'
                }
            }
            features.append(feature)
        
        geojson = {
            'type': 'FeatureCollection',
            'metadata': {
                'block': self.region_config['name'],
                'description': self.region_config['description'],
                'coordinate_system': 'pixel',
                'scale_reference': f'{PIXELS_PER_FOOT} pixels per foot (approximate)',
                'region_bounds': {
                    'x1': self.region_config['x1'],
                    'y1': self.region_config['y1'],
                    'x2': self.region_config['x2'],
                    'y2': self.region_config['y2']
                },
                'stats': dict(self.stats)
            },
            'features': features
        }
        
        return geojson
    
    def save_geojson(self, filename='plots.geojson'):
        """Save extraction results to GeoJSON file."""
        geojson = self.to_geojson()
        
        output_path = os.path.join(self.output_dir, filename)
        with open(output_path, 'w') as f:
            json.dump(geojson, f, indent=2)
        
        print(f"\nSaved GeoJSON to {output_path}")
        return output_path


def main():
    image_path = "/agent/repos/union-town-map/data/master-plan.jpg"
    output_dir = "/agent/repos/union-town-map/data/geojson"
    
    os.makedirs(output_dir, exist_ok=True)
    
    extractor = PlotExtractor(image_path, output_dir)
    extractor.load_region(BLOCK_REGION)
    extractor.extract_all()
    extractor.visualize_results()
    extractor.save_geojson('block_c_plots.geojson')
    
    print("\n" + "="*50)
    print("EXTRACTION REPORT")
    print("="*50)
    print(f"Block: {BLOCK_REGION['name']}")
    print(f"Region: ({BLOCK_REGION['x1']}, {BLOCK_REGION['y1']}) to ({BLOCK_REGION['x2']}, {BLOCK_REGION['y2']})")
    print(f"Total plots: {len(extractor.plots)}")
    print(f"Plots with OCR: {extractor.stats['ocr_success']}")
    print(f"Plots needing review: {extractor.stats['low_confidence'] + extractor.stats['ocr_failed']}")
    print(f"Parks: {len(extractor.parks)}")
    print("="*50)


if __name__ == "__main__":
    main()
