# Union Town 3D Map

Private proof-of-concept: Interactive 3D visualization of Union Town housing society, Lahore, Pakistan.

**⚠️ PRIVATE DEMO - DO NOT DISTRIBUTE**  
The master plan image is copyrighted material.

## Features

- **3D Plot Visualization:** Extruded plots color-coded by type (residential, commercial, parks)
- **Search:** Find plots by number and fly to their location
- **Fly-Through:** Animated 360° camera tour of the block
- **2D/3D Toggle:** Switch between top-down and perspective views
- **Hover Info:** Plot details on mouse hover (number, type, approximate area, status)
- **Mobile Friendly:** Responsive design with touch controls

## Quick Start

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000

## Vercel Deployment

**Zero-config deployment** - just connect GitHub repo and deploy.

```bash
cd web
npm run build  # Verify build passes
```

### Environment Variables

**None required.** The app uses free tile sources:
- Satellite: ESRI World Imagery (free tier, no key)
- Fallback: OpenStreetMap tiles

Optional env vars (see `web/.env.example`):
- `NEXT_PUBLIC_MAP_TILES_URL` - Custom tile server URL
- `NEXT_PUBLIC_MAP_STYLE_URL` - MapTiler/Mapbox style URL (requires their key)

### Build Output

- Static export compatible
- ~532KB GeoJSON data file
- No server-side API routes

## Project Structure

```
├── data/                    # Source data (not deployed)
│   ├── master-plan.jpg      # Source image (add manually)
│   └── geojson/             # Extraction outputs
├── extraction/              # Python extraction pipeline
│   ├── extract_plots_v3.py  # Main extraction script
│   ├── georeference.py      # Coordinate transformation
│   ├── requirements.txt     # Python dependencies
│   └── README.md            # Pipeline documentation
└── web/                     # Next.js app (deploy this)
    ├── src/
    │   ├── app/             # Next.js app router
    │   └── components/      # React components
    └── public/data/         # GeoJSON (deployed with app)
```

## Current Block: Block C (CKC Area)

**Extraction Results:**
| Metric | Value |
|--------|-------|
| Plots detected | 463 |
| Parks detected | 13 |
| OCR success | 61 (13.2%) |
| High confidence | 30 |
| Need review | 402 |

**Georeferencing:**
- Method: Affine transformation (approximate)
- Scale: 5.5 pixels/foot (from 30' street width)
- Center: 31.4195°N, 74.2498°E
- ⚠️ Approximate coordinates - not survey-grade

## Extending to Full Society

1. **Add master plan:** Copy `master-plan.jpg` to `data/`
2. **Configure region:** Edit `BLOCK_REGION` in `extraction/extract_plots_v3.py`
3. **Run extraction:**
   ```bash
   pip install -r extraction/requirements.txt
   python3 extraction/extract_plots_v3.py
   python3 extraction/georeference.py
   ```
4. **Copy output:** Move `plots_geo.geojson` to `web/public/data/`

**Improvement suggestions:**
- Use PaddleOCR for better small-text recognition
- Build verification UI for manual plot number entry
- Establish ground control points per block for accurate georeferencing

## Tech Stack

- **Extraction:** Python 3.12, OpenCV, Tesseract OCR, Shapely
- **Frontend:** Next.js 15, TypeScript, Tailwind CSS
- **Map:** MapLibre GL JS (3D fill-extrusion)
- **Tiles:** ESRI World Imagery (satellite), OpenStreetMap (fallback)

## License

Private - All rights reserved. The master plan image is copyrighted material and not included in this repository.
