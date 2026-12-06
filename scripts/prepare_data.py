#!/usr/bin/env python3
"""
Prepare plot data for the web app.
Adds demo statuses and converts to the format needed by the frontend.

Road width calibration:
- Measured 40ft road width in pixels: ~90 pixels
- Scale: 90 pixels / 40 ft = 2.25 pixels/ft
- 1 marla = 225 sq ft (Lahore standard)
"""
import json
import random
from math import sqrt

random.seed(42)

PIXELS_PER_FOOT = 2.25
SQ_FT_PER_MARLA = 225

STATUSES = ['available', 'reserved', 'sold', 'unavailable']
STATUS_WEIGHTS = [0.35, 0.20, 0.30, 0.15]

def calculate_polygon_area(coords):
    """Calculate area using shoelace formula"""
    n = len(coords)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += coords[i][0] * coords[j][1]
        area -= coords[j][0] * coords[i][1]
    return abs(area) / 2.0

def main():
    with open('web/public/data/plots_pixel.json', 'r') as f:
        data = json.load(f)
    
    features = data['features']
    
    status_counts = {s: 0 for s in STATUSES}
    
    for i, feature in enumerate(features):
        props = feature['properties']
        
        plot_type = props.get('type', 'residential')
        
        if plot_type == 'park':
            props['status'] = 'park'
            props['status_label'] = 'Park'
        else:
            status = random.choices(STATUSES, weights=STATUS_WEIGHTS)[0]
            props['status'] = status
            props['status_label'] = status.title()
            status_counts[status] += 1
        
        coords = feature['geometry']['coordinates'][0]
        cx = sum(p[0] for p in coords) / len(coords)
        cy = sum(p[1] for p in coords) / len(coords)
        props['centroid'] = [cx, cy]
        
        min_x = min(p[0] for p in coords)
        max_x = max(p[0] for p in coords)
        min_y = min(p[1] for p in coords)
        max_y = max(p[1] for p in coords)
        props['bounds'] = [min_x, min_y, max_x, max_y]
        
        area_sq_px = calculate_polygon_area(coords)
        
        area_sq_ft = area_sq_px / (PIXELS_PER_FOOT ** 2)
        area_marla = area_sq_ft / SQ_FT_PER_MARLA
        
        props['area_sqft'] = round(area_sq_ft)
        props['area_marla'] = round(area_marla, 1)
        props['area_label'] = f"~{props['area_marla']} marla"
        
        props['id'] = i + 1
        
        if props.get('plot_no'):
            props['verified'] = True
            props['display_number'] = f"Plot {props['plot_no']}"
        else:
            props['verified'] = False
            props['display_number'] = f"Plot {i + 1}"
    
    data['metadata']['status_counts'] = status_counts
    data['metadata']['status_counts']['park'] = sum(1 for f in features if f['properties'].get('type') == 'park')
    
    data['metadata']['image'] = {
        'width': 2000,
        'height': 1400,
        'path': '/data/masterplan.png'
    }
    
    data['metadata']['calibration'] = {
        'pixels_per_foot': PIXELS_PER_FOOT,
        'reference': '40ft road width = ~90 pixels',
        'sq_ft_per_marla': SQ_FT_PER_MARLA
    }
    
    residential = [f for f in features if f['properties'].get('type') != 'park']
    areas = [f['properties']['area_marla'] for f in residential]
    print(f"Residential plot sizes: min={min(areas):.1f}, max={max(areas):.1f}, avg={sum(areas)/len(areas):.1f} marla")
    
    with open('web/public/data/plots.json', 'w') as f:
        json.dump(data, f, indent=2)
    
    print(f"Processed {len(features)} features")
    print(f"Status counts: {status_counts}")
    print(f"Parks: {data['metadata']['status_counts']['park']}")
    print(f"Verified plot numbers: {sum(1 for f in features if f['properties'].get('verified'))}")

if __name__ == '__main__':
    main()
