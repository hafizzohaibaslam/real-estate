#!/usr/bin/env python3
"""
Georeference the extracted plots to approximate real-world coordinates.
Uses Union Town, Lahore as the reference location.

Control points are estimated from:
1. Street width measurements in the master plan
2. Approximate location of Union Town on satellite imagery

NOTE: This is an APPROXIMATE transformation for visualization purposes.
The coordinates are not survey-grade and should not be used for legal purposes.
"""
import json
import numpy as np
import os

UNION_TOWN_CENTER = {
    'lat': 31.4195,
    'lng': 74.2498
}

REGION_BOUNDS = {
    'x1': 5600,
    'y1': 2800,
    'x2': 7600,
    'y2': 4200,
    'width': 2000,
    'height': 1400
}

PIXELS_PER_FOOT = 5.5

METERS_PER_DEGREE_LAT = 111320
METERS_PER_DEGREE_LNG = 111320 * np.cos(np.radians(UNION_TOWN_CENTER['lat']))

METERS_PER_FOOT = 0.3048
METERS_PER_PIXEL = METERS_PER_FOOT / PIXELS_PER_FOOT

DEGREES_PER_PIXEL_LAT = METERS_PER_PIXEL / METERS_PER_DEGREE_LAT
DEGREES_PER_PIXEL_LNG = METERS_PER_PIXEL / METERS_PER_DEGREE_LNG

SCALE_FACTOR = 1.0
ROTATION_DEG = -15

def pixel_to_latlng(px, py):
    """Convert pixel coordinates to approximate lat/lng."""
    center_px = REGION_BOUNDS['width'] / 2
    center_py = REGION_BOUNDS['height'] / 2
    
    dx = (px - center_px) * SCALE_FACTOR
    dy = (py - center_py) * SCALE_FACTOR
    
    theta = np.radians(ROTATION_DEG)
    dx_rot = dx * np.cos(theta) - dy * np.sin(theta)
    dy_rot = dx * np.sin(theta) + dy * np.cos(theta)
    
    lng = UNION_TOWN_CENTER['lng'] + dx_rot * DEGREES_PER_PIXEL_LNG
    lat = UNION_TOWN_CENTER['lat'] - dy_rot * DEGREES_PER_PIXEL_LAT
    
    return [round(lng, 7), round(lat, 7)]

def transform_geojson(input_path, output_path):
    """Transform all coordinates in a GeoJSON file."""
    with open(input_path, 'r') as f:
        data = json.load(f)
    
    def transform_coords(coords):
        if isinstance(coords[0], list):
            return [transform_coords(c) for c in coords]
        else:
            return pixel_to_latlng(coords[0], coords[1])
    
    for feature in data['features']:
        if 'geometry' in feature and feature['geometry']:
            geom = feature['geometry']
            if geom['type'] == 'Polygon':
                geom['coordinates'] = transform_coords(geom['coordinates'])
            elif geom['type'] == 'MultiPolygon':
                geom['coordinates'] = transform_coords(geom['coordinates'])
            elif geom['type'] == 'Point':
                geom['coordinates'] = pixel_to_latlng(*geom['coordinates'])
        
        if 'properties' in feature and 'centroid' in feature['properties']:
            centroid = feature['properties']['centroid']
            feature['properties']['centroid'] = pixel_to_latlng(centroid[0], centroid[1])
    
    data['metadata']['coordinate_system'] = 'WGS84'
    data['metadata']['georeferencing'] = {
        'method': 'affine_approximate',
        'reference_center': UNION_TOWN_CENTER,
        'scale_factor': SCALE_FACTOR,
        'rotation_deg': ROTATION_DEG,
        'accuracy_note': 'APPROXIMATE - based on street width measurements and satellite alignment. Not survey-grade.',
        'control_points': [
            {'description': '30ft street width used as scale reference'},
            {'description': 'Visual alignment to Union Town satellite imagery'},
            {'description': 'Block orientation estimated from master plan'}
        ]
    }
    
    with open(output_path, 'w') as f:
        json.dump(data, f, indent=2)
    
    print(f"Transformed {len(data['features'])} features")
    print(f"Saved to {output_path}")
    
    bounds = {
        'minLng': float('inf'), 'maxLng': float('-inf'),
        'minLat': float('inf'), 'maxLat': float('-inf')
    }
    
    for feature in data['features']:
        if feature['geometry']['type'] == 'Polygon':
            for ring in feature['geometry']['coordinates']:
                for coord in ring:
                    bounds['minLng'] = min(bounds['minLng'], coord[0])
                    bounds['maxLng'] = max(bounds['maxLng'], coord[0])
                    bounds['minLat'] = min(bounds['minLat'], coord[1])
                    bounds['maxLat'] = max(bounds['maxLat'], coord[1])
    
    print(f"\nBounds:")
    print(f"  Lat: {bounds['minLat']:.6f} to {bounds['maxLat']:.6f}")
    print(f"  Lng: {bounds['minLng']:.6f} to {bounds['maxLng']:.6f}")
    
    center_lat = (bounds['minLat'] + bounds['maxLat']) / 2
    center_lng = (bounds['minLng'] + bounds['maxLng']) / 2
    print(f"  Center: [{center_lng:.6f}, {center_lat:.6f}]")
    
    return data

if __name__ == "__main__":
    input_path = "/agent/repos/union-town-map/data/geojson/block_c_plots_v3.geojson"
    output_path = "/agent/repos/union-town-map/web/public/data/plots_geo.geojson"
    
    transform_geojson(input_path, output_path)
