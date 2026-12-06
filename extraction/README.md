# Plot Extraction Pipeline

This directory contains scripts to extract plot polygons, OCR plot numbers, and georeference the data from Union Town master plan images.

## Requirements

```bash
pip install opencv-python-headless pillow pytesseract shapely geojson scipy scikit-image
sudo apt-get install tesseract-ocr
```

## Pipeline Scripts

### 1. `extract_plots_v3.py` - Main Extraction

Uses watershed segmentation from black outlines to detect individual plots.

```bash
python3 extraction/extract_plots_v3.py
```

**Output:**
- `data/geojson/block_c_plots_v3.geojson` - GeoJSON with pixel coordinates
- `data/geojson/visualization_v3.png` - Visual overlay of detected plots
- `data/geojson/grid_lines.png` - Detected plot boundaries

**Configuration:**
Edit `BLOCK_REGION` at the top of the script to process different areas:

```python
BLOCK_REGION = {
    'name': 'Block_C_CKC',
    'x1': 5600,  # Left edge in pixels
    'y1': 2800,  # Top edge in pixels
    'x2': 7600,  # Right edge in pixels
    'y2': 4200,  # Bottom edge in pixels
    'description': 'Your block description'
}
```

### 2. `georeference.py` - Coordinate Transformation

Converts pixel coordinates to approximate WGS84 lat/lng.

```bash
python3 extraction/georeference.py
```

**Output:**
- `web/public/data/plots_geo.geojson` - Georeferenced GeoJSON

**Configuration:**
Edit `UNION_TOWN_CENTER` to adjust the reference point:

```python
UNION_TOWN_CENTER = {
    'lat': 31.4195,
    'lng': 74.2498
}
```

### 3. `analyze_colors.py` - Color Analysis (Optional)

Analyze color palette of a region to tune segmentation parameters.

```bash
python3 extraction/analyze_colors.py
```

## Adding More Blocks

1. Identify the pixel bounds of the new block in the master plan
2. Create a new region config in `extract_plots_v3.py`
3. Run extraction
4. Adjust georeferencing center point for the new block
5. Run georeferencing
6. Copy output to `web/public/data/`

## Accuracy Notes

For Block C extraction:
- **Total plots detected:** 463
- **OCR success rate:** 13.2% (61 plots)
- **High confidence:** 30 plots
- **Needs review:** 402 plots

### Main Failure Cases

1. **Small text size:** Plot numbers are small relative to plot area
2. **Font variation:** Some numbers have decorative fonts
3. **Overlapping text:** Labels may cross plot boundaries
4. **Low contrast:** Text color similar to background in some plots

### Improvement Suggestions

1. Use PaddleOCR instead of Tesseract for better accuracy on small text
2. Train a custom OCR model on plot number samples
3. Manual verification workflow for flagged plots
4. Increase image resolution if source allows
