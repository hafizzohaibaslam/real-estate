'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Map, NavigationControl, ScaleControl, Popup } from 'maplibre-gl';
import type { GeoJSON, Feature, Polygon } from 'geojson';

interface PlotProperties {
  id: string | number;
  plot_no: string | null;
  type: string;
  area_sqft_approx: number;
  confidence: number;
  needs_review: boolean;
  status: string;
  centroid: [number, number];
  name?: string;
}

interface MapData {
  type: 'FeatureCollection';
  metadata: {
    block: string;
    description: string;
    stats: {
      total_plots: number;
      total_parks: number;
      ocr_success: number;
      ocr_success_rate: number;
      high_confidence: number;
      needs_review: number;
    };
  };
  features: Feature<Polygon, PlotProperties>[];
}

interface Map3DProps {
  onStatsUpdate: (stats: MapData['metadata']['stats'] | null) => void;
  searchPlot: string;
  is3D: boolean;
  isFlying: boolean;
  onFlyComplete: () => void;
}

const PLOT_COLORS = {
  residential: '#f59e0b',
  commercial: '#ef4444',
  park: '#22c55e',
  unknown: '#6b7280',
};

const CENTER: [number, number] = [74.249798, 31.419507];
const INITIAL_ZOOM = 17.5;
const INITIAL_PITCH = 0;
const PITCH_3D = 60;
const BEARING_3D = -30;

export default function Map3D({ 
  onStatsUpdate, 
  searchPlot, 
  is3D, 
  isFlying,
  onFlyComplete 
}: Map3DProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const popup = useRef<Popup | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mapData, setMapData] = useState<MapData | null>(null);
  const flyAnimationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    map.current = new Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'osm-tiles': {
            type: 'raster',
            tiles: [
              'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
            ],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
          'satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            attribution: '© Esri',
          },
        },
        layers: [
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite',
            minzoom: 0,
            maxzoom: 22,
          },
        ],
      },
      center: CENTER,
      zoom: INITIAL_ZOOM,
      pitch: INITIAL_PITCH,
      bearing: 0,
      maxZoom: 22,
      minZoom: 14,
    });

    map.current.addControl(new NavigationControl(), 'top-right');
    map.current.addControl(new ScaleControl(), 'bottom-right');

    popup.current = new Popup({
      closeButton: false,
      closeOnClick: false,
    });

    map.current.on('load', async () => {
      try {
        const response = await fetch('/data/plots_geo.geojson');
        const data: MapData = await response.json();
        setMapData(data);
        onStatsUpdate(data.metadata.stats);

        const plots = data.features.filter(f => f.properties.type !== 'park');
        const parks = data.features.filter(f => f.properties.type === 'park');

        map.current!.addSource('plots', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: plots },
        });

        map.current!.addSource('parks', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: parks },
        });

        map.current!.addLayer({
          id: 'parks-fill',
          type: 'fill-extrusion',
          source: 'parks',
          paint: {
            'fill-extrusion-color': PLOT_COLORS.park,
            'fill-extrusion-height': 2,
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.7,
          },
        });

        map.current!.addLayer({
          id: 'plots-fill',
          type: 'fill-extrusion',
          source: 'plots',
          paint: {
            'fill-extrusion-color': [
              'match',
              ['get', 'type'],
              'residential', PLOT_COLORS.residential,
              'commercial', PLOT_COLORS.commercial,
              PLOT_COLORS.unknown,
            ],
            'fill-extrusion-height': [
              'case',
              ['==', ['get', 'type'], 'commercial'], 15,
              8,
            ],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.85,
          },
        });

        map.current!.addLayer({
          id: 'plots-outline',
          type: 'line',
          source: 'plots',
          paint: {
            'line-color': [
              'case',
              ['get', 'needs_review'],
              '#ef4444',
              '#ffffff',
            ],
            'line-width': 1.5,
            'line-opacity': 0.8,
          },
        });

        map.current!.on('mousemove', 'plots-fill', (e) => {
          if (e.features && e.features.length > 0) {
            map.current!.getCanvas().style.cursor = 'pointer';
            const feature = e.features[0];
            const props = feature.properties as unknown as PlotProperties;
            
            const plotNo = props.plot_no || 'Unknown';
            const type = props.type.charAt(0).toUpperCase() + props.type.slice(1);
            const area = props.area_sqft_approx?.toLocaleString() || 'N/A';
            const status = props.status || 'Available';
            const confidence = props.confidence || 0;
            
            popup.current!
              .setLngLat(e.lngLat)
              .setHTML(`
                <div style="font-family: 'Inter', system-ui;">
                  <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">
                    Plot ${plotNo}
                  </div>
                  <div style="display: grid; gap: 4px; font-size: 13px; opacity: 0.8;">
                    <div><span style="opacity: 0.6;">Type:</span> ${type}</div>
                    <div><span style="opacity: 0.6;">Area:</span> ~${area} sq ft</div>
                    <div><span style="opacity: 0.6;">Status:</span> ${status}</div>
                    ${confidence > 0 ? `<div><span style="opacity: 0.6;">OCR Conf:</span> ${confidence.toFixed(0)}%</div>` : ''}
                  </div>
                </div>
              `)
              .addTo(map.current!);
          }
        });

        map.current!.on('mouseleave', 'plots-fill', () => {
          map.current!.getCanvas().style.cursor = '';
          popup.current!.remove();
        });

        map.current!.on('click', 'plots-fill', (e) => {
          if (e.features && e.features.length > 0) {
            const feature = e.features[0];
            const centroid = JSON.parse(feature.properties?.centroid || '[]');
            if (centroid.length === 2) {
              map.current!.flyTo({
                center: centroid,
                zoom: 19,
                pitch: 60,
                duration: 1000,
              });
            }
          }
        });

        setLoaded(true);
      } catch (error) {
        console.error('Error loading map data:', error);
      }
    });

    return () => {
      if (flyAnimationRef.current) {
        cancelAnimationFrame(flyAnimationRef.current);
      }
      map.current?.remove();
      map.current = null;
    };
  }, [onStatsUpdate]);

  useEffect(() => {
    if (!map.current || !loaded) return;

    map.current.easeTo({
      pitch: is3D ? PITCH_3D : INITIAL_PITCH,
      bearing: is3D ? BEARING_3D : 0,
      duration: 1000,
    });
  }, [is3D, loaded]);

  useEffect(() => {
    if (!map.current || !loaded || !searchPlot || !mapData) return;

    const searchLower = searchPlot.toLowerCase().trim();
    const matchingFeature = mapData.features.find(f => {
      const plotNo = f.properties.plot_no?.toLowerCase();
      return plotNo === searchLower;
    });

    if (matchingFeature && matchingFeature.properties.centroid) {
      const centroid = matchingFeature.properties.centroid;
      map.current.flyTo({
        center: centroid,
        zoom: 19,
        pitch: 60,
        bearing: 0,
        duration: 2000,
      });
    }
  }, [searchPlot, loaded, mapData]);

  const startFlyThrough = useCallback(() => {
    if (!map.current || !loaded) return;

    const duration = 20000;
    const startTime = performance.now();
    const startBearing = map.current.getBearing();

    map.current.easeTo({
      pitch: 70,
      zoom: 18,
      center: CENTER,
      duration: 2000,
    });

    setTimeout(() => {
      const animate = (time: number) => {
        if (!map.current) return;

        const elapsed = time - startTime - 2000;
        const progress = Math.min(elapsed / duration, 1);

        const bearing = startBearing + progress * 360;
        map.current.setBearing(bearing);

        if (progress < 1) {
          flyAnimationRef.current = requestAnimationFrame(animate);
        } else {
          map.current.easeTo({
            pitch: is3D ? PITCH_3D : 0,
            bearing: is3D ? BEARING_3D : 0,
            zoom: INITIAL_ZOOM,
            center: CENTER,
            duration: 2000,
          });
          onFlyComplete();
        }
      };

      flyAnimationRef.current = requestAnimationFrame(animate);
    }, 2000);
  }, [loaded, is3D, onFlyComplete]);

  useEffect(() => {
    if (isFlying) {
      startFlyThrough();
    } else if (flyAnimationRef.current) {
      cancelAnimationFrame(flyAnimationRef.current);
      flyAnimationRef.current = null;
    }
  }, [isFlying, startFlyThrough]);

  return (
    <div ref={mapContainer} className="w-full h-full" />
  );
}
