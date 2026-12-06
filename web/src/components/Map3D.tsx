'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl, { 
  Map as MapLibreMap, 
  NavigationControl, 
  ScaleControl, 
  Popup, 
  LngLatBounds 
} from 'maplibre-gl';
import type { Feature, Polygon } from 'geojson';

// Configure MapLibre worker URL for Next.js compatibility
if (typeof window !== 'undefined') {
  (maplibregl as unknown as { workerUrl: string }).workerUrl = 
    'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl-csp-worker.js';
}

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

const PLOT_COLORS: Record<string, string> = {
  residential: '#f59e0b',
  commercial: '#ef4444',
  park: '#22c55e',
  unknown: '#94a3b8',
};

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
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [dataCenter, setDataCenter] = useState<[number, number] | null>(null);
  const flyAnimationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    // Start with a default center, will be updated when data loads
    const mapInstance = new MapLibreMap({
      container: mapContainer.current,
      style: {
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        sources: {},
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: {
              'background-color': '#1a1a2e',
            },
          },
        ],
      },
      center: [74.249798, 31.419507],
      zoom: 19, // Start zoomed in
      pitch: is3D ? PITCH_3D : 0,
      bearing: is3D ? BEARING_3D : 0,
      maxZoom: 22,
      minZoom: 14,
    });

    mapRef.current = mapInstance;

    mapInstance.addControl(new NavigationControl(), 'top-right');
    mapInstance.addControl(new ScaleControl(), 'bottom-right');

    popupRef.current = new Popup({
      closeButton: false,
      closeOnClick: false,
    });

    mapInstance.on('load', async () => {
      console.log('[Map] Map loaded, fetching GeoJSON...');
      
      try {
        const response = await fetch('/data/plots_geo.geojson');
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data: MapData = await response.json();
        console.log('[Map] GeoJSON loaded:', data.features.length, 'features');
        
        setMapData(data);
        onStatsUpdate(data.metadata.stats);

        // Calculate bounds from features
        const bounds = new LngLatBounds();
        let validCoords = 0;
        data.features.forEach(f => {
          if (f.geometry && f.geometry.type === 'Polygon' && f.geometry.coordinates[0]) {
            f.geometry.coordinates[0].forEach(coord => {
              if (Array.isArray(coord) && coord.length >= 2) {
                bounds.extend([coord[0], coord[1]]);
                validCoords++;
              }
            });
          }
        });
        
        console.log('[Map] Valid coords:', validCoords);
        console.log('[Map] Bounds:', bounds.toArray());
        
        const center = bounds.getCenter();
        setDataCenter([center.lng, center.lat]);
        console.log('[Map] Center:', center.lng, center.lat);

        // Separate plots and parks
        const plots = data.features.filter(f => f.properties && f.properties.type !== 'park');
        const parks = data.features.filter(f => f.properties && f.properties.type === 'park');
        console.log('[Map] Plots:', plots.length, 'Parks:', parks.length);

        // Add sources
        mapInstance.addSource('plots', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: plots },
        });

        mapInstance.addSource('parks', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: parks },
        });

        // Add simple 2D fill layers first (these should always be visible)
        mapInstance.addLayer({
          id: 'parks-fill-2d',
          type: 'fill',
          source: 'parks',
          paint: {
            'fill-color': PLOT_COLORS.park,
            'fill-opacity': 0.7,
          },
        });

        mapInstance.addLayer({
          id: 'plots-fill-2d',
          type: 'fill',
          source: 'plots',
          paint: {
            'fill-color': [
              'match',
              ['get', 'type'],
              'residential', PLOT_COLORS.residential,
              'commercial', PLOT_COLORS.commercial,
              PLOT_COLORS.unknown,
            ],
            'fill-opacity': 0.7,
          },
        });

        // Add outlines
        mapInstance.addLayer({
          id: 'parks-outline',
          type: 'line',
          source: 'parks',
          paint: {
            'line-color': '#15803d',
            'line-width': 2,
          },
        });

        mapInstance.addLayer({
          id: 'plots-outline',
          type: 'line',
          source: 'plots',
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'needs_review'], true],
              '#dc2626',
              '#ffffff',
            ],
            'line-width': 1.5,
          },
        });

        // Add 3D extrusion layers (on top)
        mapInstance.addLayer({
          id: 'plots-fill-3d',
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
              ['==', ['get', 'type'], 'commercial'], 20,
              10,
            ],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.9,
          },
        });

        // Jump to the data bounds immediately
        console.log('[Map] Flying to bounds...');
        mapInstance.jumpTo({
          center: [center.lng, center.lat],
          zoom: 19,
          pitch: is3D ? PITCH_3D : 0,
          bearing: is3D ? BEARING_3D : 0,
        });

        // Hover interactions on 2D layer (more reliable)
        mapInstance.on('mousemove', 'plots-fill-2d', (e) => {
          if (e.features && e.features.length > 0) {
            mapInstance.getCanvas().style.cursor = 'pointer';
            const feature = e.features[0];
            const props = feature.properties;
            
            const plotNo = props?.plot_no || 'Unknown';
            const type = (props?.type || 'unknown').charAt(0).toUpperCase() + (props?.type || 'unknown').slice(1);
            const area = props?.area_sqft_approx?.toLocaleString() || 'N/A';
            const status = props?.status || 'Available';
            const confidence = props?.confidence || 0;
            const inferred = props?.inferred;
            
            popupRef.current!
              .setLngLat(e.lngLat)
              .setHTML(`
                <div style="font-family: 'Inter', system-ui;">
                  <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">
                    Plot ${plotNo}${inferred ? ' (inferred)' : ''}
                  </div>
                  <div style="display: grid; gap: 4px; font-size: 13px; opacity: 0.8;">
                    <div><span style="opacity: 0.6;">Type:</span> ${type}</div>
                    <div><span style="opacity: 0.6;">Area:</span> ~${area} sq ft</div>
                    <div><span style="opacity: 0.6;">Status:</span> ${status}</div>
                    ${confidence > 0 ? `<div><span style="opacity: 0.6;">Confidence:</span> ${confidence.toFixed(0)}%</div>` : ''}
                  </div>
                </div>
              `)
              .addTo(mapInstance);
          }
        });

        mapInstance.on('mouseleave', 'plots-fill-2d', () => {
          mapInstance.getCanvas().style.cursor = '';
          popupRef.current!.remove();
        });

        mapInstance.on('click', 'plots-fill-2d', (e) => {
          if (e.features && e.features.length > 0) {
            const feature = e.features[0];
            let centroid: [number, number] | null = null;
            
            try {
              const centroidStr = feature.properties?.centroid;
              if (centroidStr) {
                centroid = JSON.parse(centroidStr);
              }
            } catch {
              // Calculate from geometry
              if (feature.geometry.type === 'Polygon') {
                const coords = (feature.geometry as Polygon).coordinates[0];
                const lng = coords.reduce((sum: number, c: number[]) => sum + c[0], 0) / coords.length;
                const lat = coords.reduce((sum: number, c: number[]) => sum + c[1], 0) / coords.length;
                centroid = [lng, lat];
              }
            }
            
            if (centroid) {
              mapInstance.flyTo({
                center: centroid,
                zoom: 20,
                pitch: 60,
                duration: 1000,
              });
            }
          }
        });

        setLoaded(true);
        console.log('[Map] Setup complete');
        
      } catch (error) {
        console.error('[Map] Error loading map data:', error);
      }
    });

    mapInstance.on('error', (e) => {
      console.error('[Map] MapLibre error:', e.error?.message || e);
    });

    return () => {
      if (flyAnimationRef.current) {
        cancelAnimationFrame(flyAnimationRef.current);
      }
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [onStatsUpdate, is3D]);

  useEffect(() => {
    if (!mapRef.current || !loaded) return;

    mapRef.current.easeTo({
      pitch: is3D ? PITCH_3D : 0,
      bearing: is3D ? BEARING_3D : 0,
      duration: 1000,
    });
  }, [is3D, loaded]);

  useEffect(() => {
    if (!mapRef.current || !loaded || !searchPlot || !mapData) return;

    const searchLower = searchPlot.toLowerCase().trim();
    const matchingFeature = mapData.features.find(f => {
      const plotNo = f.properties.plot_no?.toString().toLowerCase();
      return plotNo === searchLower;
    });

    if (matchingFeature) {
      let centroid: [number, number] | null = null;
      
      try {
        centroid = matchingFeature.properties.centroid;
      } catch {
        if (matchingFeature.geometry.type === 'Polygon') {
          const coords = matchingFeature.geometry.coordinates[0];
          const lng = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
          const lat = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
          centroid = [lng, lat];
        }
      }
      
      if (centroid) {
        mapRef.current.flyTo({
          center: centroid,
          zoom: 20,
          pitch: 60,
          bearing: 0,
          duration: 2000,
        });
      }
    }
  }, [searchPlot, loaded, mapData]);

  const startFlyThrough = useCallback(() => {
    if (!mapRef.current || !loaded || !dataCenter) return;

    const duration = 20000;
    const startTime = performance.now();
    const startBearing = mapRef.current.getBearing();

    mapRef.current.easeTo({
      pitch: 70,
      zoom: 19,
      center: dataCenter,
      duration: 2000,
    });

    setTimeout(() => {
      const animate = (time: number) => {
        if (!mapRef.current) return;

        const elapsed = time - startTime - 2000;
        const progress = Math.min(elapsed / duration, 1);

        const bearing = startBearing + progress * 360;
        mapRef.current.setBearing(bearing);

        if (progress < 1) {
          flyAnimationRef.current = requestAnimationFrame(animate);
        } else {
          mapRef.current.easeTo({
            pitch: is3D ? PITCH_3D : 0,
            bearing: is3D ? BEARING_3D : 0,
            zoom: 19,
            center: dataCenter,
            duration: 2000,
          });
          onFlyComplete();
        }
      };

      flyAnimationRef.current = requestAnimationFrame(animate);
    }, 2000);
  }, [loaded, is3D, onFlyComplete, dataCenter]);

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
