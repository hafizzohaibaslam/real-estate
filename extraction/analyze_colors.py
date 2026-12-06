#!/usr/bin/env python3
"""
Analyze color palette and structure of the master plan image.
"""
import cv2
import numpy as np
from PIL import Image
from collections import Counter

def analyze_region(image_path, x1, y1, x2, y2):
    """Analyze colors in a specific region of the master plan."""
    img = Image.open(image_path)
    print(f"Full image size: {img.size}")
    
    region = img.crop((x1, y1, x2, y2))
    region_np = np.array(region)
    
    if region_np.shape[2] == 4:
        region_np = region_np[:, :, :3]
    
    print(f"Region size: {region.size}")
    print(f"Region shape: {region_np.shape}")
    
    region.save("/agent/repos/union-town-map/data/analysis_region.png")
    print("Saved analysis region to data/analysis_region.png")
    
    hsv = cv2.cvtColor(region_np, cv2.COLOR_RGB2HSV)
    
    pixels = region_np.reshape(-1, 3)
    pixel_tuples = [tuple(p) for p in pixels]
    color_counts = Counter(pixel_tuples)
    
    print("\nTop 20 most common colors (RGB):")
    for color, count in color_counts.most_common(20):
        pct = count / len(pixel_tuples) * 100
        print(f"  RGB{color}: {count} pixels ({pct:.2f}%)")
    
    unique_colors = set()
    for color, count in color_counts.items():
        if count > 100:
            unique_colors.add(color)
    
    print(f"\nUnique colors (>100 pixels): {len(unique_colors)}")
    
    gray = cv2.cvtColor(region_np, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    edge_pct = np.sum(edges > 0) / edges.size * 100
    print(f"\nEdge coverage: {edge_pct:.2f}%")
    
    return region_np

if __name__ == "__main__":
    image_path = "/agent/repos/union-town-map/data/master-plan.jpg"
    region = analyze_region(image_path, 6000, 3000, 7400, 4000)
