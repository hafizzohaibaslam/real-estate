'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore, Plot, STATUS_COLORS, formatArea } from '@/store/plotStore';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2 } from 'lucide-react';

const PADDING = 100;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.15;

interface Transform {
  x: number;
  y: number;
  scale: number;
}

export function MasterplanView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { 
    society, getFilteredPlots, selectedPlot, hoveredPlot,
    setSelectedPlot, setHoveredPlot 
  } = useStore();
  
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 0.3 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  
  const filteredPlots = getFilteredPlots();
  const filteredIds = new Set(filteredPlots.map(p => p.id));
  
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !society) return;
    
    const { width, height } = canvas;
    const { scale, x, y } = transform;
    
    ctx.clearRect(0, 0, width, height);
    
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.scale(scale, scale);
    
    const centerX = society.bounds[2] / 2;
    const centerY = society.bounds[3] / 2;
    ctx.translate(-centerX, -centerY);
    
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-50, -50, society.bounds[2] + 100, society.bounds[3] + 100);
    
    for (const road of society.roads) {
      // Green verge along roads
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = road.width + 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      ctx.beginPath();
      for (const seg of road.segments) {
        ctx.moveTo(seg.start.x, seg.start.y);
        ctx.lineTo(seg.end.x, seg.end.y);
      }
      ctx.stroke();
      
      // Asphalt road
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = road.width;
      
      ctx.beginPath();
      for (const seg of road.segments) {
        ctx.moveTo(seg.start.x, seg.start.y);
        ctx.lineTo(seg.end.x, seg.end.y);
      }
      ctx.stroke();
      
      // Center line
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 18]);
      ctx.beginPath();
      for (const seg of road.segments) {
        ctx.moveTo(seg.start.x, seg.start.y);
        ctx.lineTo(seg.end.x, seg.end.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    
    for (const park of society.parks) {
      ctx.fillStyle = '#bbf7d0';
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      
      ctx.beginPath();
      ctx.moveTo(park.polygon[0].x, park.polygon[0].y);
      for (let i = 1; i < park.polygon.length; i++) {
        ctx.lineTo(park.polygon[i].x, park.polygon[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      
      const parkW = park.bounds[2] - park.bounds[0];
      const parkH = park.bounds[3] - park.bounds[1];
      const treeCount = Math.floor((parkW * parkH) / 8000);
      
      for (let i = 0; i < treeCount; i++) {
        const tx = park.bounds[0] + 20 + Math.random() * (parkW - 40);
        const ty = park.bounds[1] + 20 + Math.random() * (parkH - 40);
        const r = 8 + Math.random() * 6;
        
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${130 + Math.random() * 20}, 60%, ${45 + Math.random() * 15}%)`;
        ctx.fill();
      }
      
      if (scale > 0.15) {
        ctx.fillStyle = '#059669';
        ctx.font = `bold ${Math.max(12, 16 / scale)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(park.name, park.centroid.x, park.centroid.y);
      }
    }
    
    for (const amenity of society.amenities) {
      ctx.fillStyle = '#f3f4f6';
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      
      ctx.beginPath();
      ctx.moveTo(amenity.polygon[0].x, amenity.polygon[0].y);
      for (let i = 1; i < amenity.polygon.length; i++) {
        ctx.lineTo(amenity.polygon[i].x, amenity.polygon[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      
      ctx.font = `${24 / scale}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(amenity.icon, amenity.centroid.x, amenity.centroid.y);
      
      if (scale > 0.2) {
        ctx.fillStyle = '#374151';
        ctx.font = `bold ${Math.max(10, 12 / scale)}px Inter, sans-serif`;
        ctx.fillText(amenity.name, amenity.centroid.x, amenity.centroid.y + 20);
      }
    }
    
    for (const plot of society.plots) {
      const isFiltered = filteredIds.has(plot.id);
      const isSelected = selectedPlot?.id === plot.id;
      const isHovered = hoveredPlot?.id === plot.id;
      
      if (!isFiltered && !isSelected) {
        ctx.globalAlpha = 0.3;
      }
      
      let fillColor = '#fef3c7';
      if (plot.type === 'commercial') {
        fillColor = '#e0e7ff';
      } else if (isSelected) {
        fillColor = '#DCEBFF';
      } else if (isHovered) {
        fillColor = '#fef9c3';
      }
      
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = isSelected ? '#3b82f6' : isHovered ? '#fbbf24' : '#d4d4d4';
      ctx.lineWidth = isSelected ? 3 : isHovered ? 2 : 1;
      
      ctx.beginPath();
      ctx.moveTo(plot.polygon[0].x, plot.polygon[0].y);
      for (let i = 1; i < plot.polygon.length; i++) {
        ctx.lineTo(plot.polygon[i].x, plot.polygon[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      
      ctx.globalAlpha = 1;
    }
    
    if (scale > 0.25) {
      for (const plot of society.plots) {
        if (!filteredIds.has(plot.id) && selectedPlot?.id !== plot.id) continue;
        
        ctx.fillStyle = '#374151';
        ctx.font = `bold ${Math.max(8, 10 / scale)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(plot.number), plot.centroid.x, plot.centroid.y - 5);
        
        ctx.fillStyle = '#6b7280';
        ctx.font = `${Math.max(6, 8 / scale)}px Inter, sans-serif`;
        ctx.fillText(formatArea(plot.marla), plot.centroid.x, plot.centroid.y + 8);
      }
    }
    
    // Only show status pins at medium zoom (0.2-0.5) and limit count
    if (scale >= 0.2 && scale < 0.5) {
      const visiblePlots = society.plots.filter(p => filteredIds.has(p.id)).slice(0, 200);
      for (const plot of visiblePlots) {
        const pinSize = Math.max(3, 5 / scale);
        ctx.beginPath();
        ctx.arc(plot.centroid.x, plot.centroid.y, pinSize, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(plot.centroid.x, plot.centroid.y, pinSize - 1.5, 0, Math.PI * 2);
        ctx.fillStyle = STATUS_COLORS[plot.status];
        ctx.fill();
      }
    }
    
    if (scale > 0.15) {
      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 24px Inter, sans-serif';
      ctx.textAlign = 'center';
      
      ctx.fillText('Block A', 700, 2400);
      ctx.fillText('Block B', 2100, 2400);
      ctx.fillText('Block C', 700, 1000);
      ctx.fillText('Block D', 2100, 1000);
    }
    
    ctx.restore();
    
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(width - 120, height - 60, 100, 40, 8);
    ctx.fill();
    ctx.stroke();
    
    const scaleBarLength = 100 * scale;
    const realFeet = 100 / scale;
    
    ctx.fillStyle = '#374151';
    ctx.fillRect(width - 110, height - 45, 80, 4);
    
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(realFeet)} ft`, width - 70, height - 30);
    
    ctx.save();
    ctx.translate(50, height - 50);
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(5, -10);
    ctx.lineTo(-5, -10);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(5, 10);
    ctx.lineTo(-5, 10);
    ctx.closePath();
    ctx.fillStyle = '#e5e7eb';
    ctx.fill();
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#374151';
    ctx.fillText('N', 0, -25);
    ctx.restore();
    
  }, [society, transform, filteredIds, selectedPlot, hoveredPlot]);
  
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setSize({ width: rect.width, height: rect.height });
        canvasRef.current.width = rect.width * window.devicePixelRatio;
        canvasRef.current.height = rect.height * window.devicePixelRatio;
        canvasRef.current.style.width = `${rect.width}px`;
        canvasRef.current.style.height = `${rect.height}px`;
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  useEffect(() => {
    draw();
  }, [draw, size]);
  
  const screenToWorld = useCallback((screenX: number, screenY: number) => {
    if (!society) return { x: 0, y: 0 };
    
    const { scale, x, y } = transform;
    const centerX = society.bounds[2] / 2;
    const centerY = society.bounds[3] / 2;
    
    const worldX = (screenX - size.width / 2 - x) / scale + centerX;
    const worldY = (screenY - size.height / 2 - y) / scale + centerY;
    
    return { x: worldX, y: worldY };
  }, [transform, society, size]);
  
  const findPlotAtPoint = useCallback((wx: number, wy: number): Plot | null => {
    if (!society) return null;
    
    for (const plot of society.plots) {
      const [minX, minY, maxX, maxY] = plot.bounds;
      if (wx >= minX && wx <= maxX && wy >= minY && wy <= maxY) {
        const poly = plot.polygon;
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const xi = poly[i].x, yi = poly[i].y;
          const xj = poly[j].x, yj = poly[j].y;
          if (((yi > wy) !== (yj > wy)) && (wx < (xj - xi) * (wy - yi) / (yj - yi) + xi)) {
            inside = !inside;
          }
        }
        if (inside) return plot;
      }
    }
    return null;
  }, [society]);
  
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - transform.x, y: e.clientY - transform.y });
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    if (isDragging) {
      setTransform(t => ({
        ...t,
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      }));
    } else {
      const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const plot = findPlotAtPoint(world.x, world.y);
      setHoveredPlot(plot);
    }
  };
  
  const handleMouseUp = () => {
    setIsDragging(false);
  };
  
  const handleClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const plot = findPlotAtPoint(world.x, world.y);
    setSelectedPlot(plot);
  };
  
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    setTransform(t => ({
      ...t,
      scale: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.scale + delta)),
    }));
  };
  
  const zoomIn = () => setTransform(t => ({ ...t, scale: Math.min(MAX_ZOOM, t.scale + ZOOM_STEP) }));
  const zoomOut = () => setTransform(t => ({ ...t, scale: Math.max(MIN_ZOOM, t.scale - ZOOM_STEP) }));
  const reset = () => setTransform({ x: 0, y: 0, scale: 0.3 });
  
  return (
    <div ref={containerRef} className="h-full w-full relative bg-slate-100">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleClick}
        onWheel={handleWheel}
        className="cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
      />
      
      <div className="absolute top-4 right-4 flex flex-col gap-1 bg-white rounded-xl shadow-lg p-1.5">
        <button onClick={zoomIn} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom in">
          <ZoomIn className="w-5 h-5 text-gray-600" />
        </button>
        <button onClick={zoomOut} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom out">
          <ZoomOut className="w-5 h-5 text-gray-600" />
        </button>
        <div className="w-full h-px bg-gray-200" />
        <button onClick={reset} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Reset view">
          <RotateCcw className="w-5 h-5 text-gray-600" />
        </button>
      </div>
    </div>
  );
}
