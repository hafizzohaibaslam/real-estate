'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useStore, Plot, STATUS_COLORS, formatArea } from '@/store/plotStore';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2 } from 'lucide-react';

const MIN_ZOOM = 0.08;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.12;
const LABEL_ZOOM_THRESHOLD = 0.35;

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
  
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 0.25 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [initialized, setInitialized] = useState(false);
  
  const filteredPlots = getFilteredPlots();
  const filteredIds = useMemo(() => new Set(filteredPlots.map(p => p.id)), [filteredPlots]);
  
  // Fit to bounds on first load
  useEffect(() => {
    if (society && size.width > 0 && !initialized) {
      const bounds = society.bounds;
      const societyWidth = bounds[2] - bounds[0];
      const societyHeight = bounds[3] - bounds[1];
      const padding = 80;
      const scaleX = (size.width - padding * 2) / societyWidth;
      const scaleY = (size.height - padding * 2) / societyHeight;
      const scale = Math.min(scaleX, scaleY, 0.5);
      setTransform({ x: 0, y: 0, scale });
      setInitialized(true);
    }
  }, [society, size, initialized]);
  
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !society) return;
    
    const { width, height } = canvas;
    const { scale, x, y } = transform;
    
    ctx.clearRect(0, 0, width, height);
    
    // Sky gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#e0f2fe');
    bgGrad.addColorStop(1, '#f0fdf4');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
    
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.scale(scale, scale);
    
    const centerX = society.bounds[2] / 2;
    const centerY = society.bounds[3] / 2;
    ctx.translate(-centerX, -centerY);
    
    // Ground fill for entire society
    ctx.fillStyle = '#f5f0e6'; // Soft warm beige
    ctx.fillRect(-20, -20, society.bounds[2] + 40, society.bounds[3] + 40);
    
    // Society boundary wall
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, society.bounds[2], society.bounds[3]);
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, society.bounds[2] - 4, society.bounds[3] - 4);
    
    // Draw roads with verges
    for (const road of society.roads) {
      const { x: rx, y: ry, w: rw, h: rh } = road.bounds;
      
      // Green verge (wider than road)
      const vergeSize = 12;
      ctx.fillStyle = '#bbf7d0';
      if (rw > rh) {
        ctx.fillRect(rx, ry - vergeSize, rw, rh + vergeSize * 2);
      } else {
        ctx.fillRect(rx - vergeSize, ry, rw + vergeSize * 2, rh);
      }
      
      // Asphalt
      ctx.fillStyle = '#78716c';
      ctx.fillRect(rx, ry, rw, rh);
      
      // Center line dashes
      ctx.strokeStyle = '#fafaf9';
      ctx.lineWidth = 2;
      ctx.setLineDash([15, 20]);
      ctx.beginPath();
      if (rw > rh) {
        ctx.moveTo(rx, ry + rh / 2);
        ctx.lineTo(rx + rw, ry + rh / 2);
      } else {
        ctx.moveTo(rx + rw / 2, ry);
        ctx.lineTo(rx + rw / 2, ry + rh);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    
    // Roundabout
    if (society.roundabout) {
      const { center, radius } = society.roundabout;
      
      // Outer circle (road)
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius + 30, 0, Math.PI * 2);
      ctx.fillStyle = '#78716c';
      ctx.fill();
      
      // Inner landscaping
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#86efac';
      ctx.fill();
      
      // Fountain in center
      ctx.beginPath();
      ctx.arc(center.x, center.y, 25, 0, Math.PI * 2);
      ctx.fillStyle = '#7dd3fc';
      ctx.fill();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    
    // Parks
    for (const park of society.parks) {
      const [minX, minY, maxX, maxY] = park.bounds;
      const pw = maxX - minX;
      const ph = maxY - minY;
      
      // Park grass
      ctx.fillStyle = '#86efac';
      ctx.fillRect(minX, minY, pw, ph);
      
      // Park border
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.strokeRect(minX, minY, pw, ph);
      
      // Trees (varied)
      const treeCount = Math.floor((pw * ph) / 1500);
      for (let i = 0; i < treeCount; i++) {
        const tx = minX + 15 + Math.random() * (pw - 30);
        const ty = minY + 15 + Math.random() * (ph - 30);
        const r = 8 + Math.random() * 8;
        const hue = 125 + Math.random() * 20;
        const light = 35 + Math.random() * 15;
        
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${hue}, 55%, ${light}%)`;
        ctx.fill();
      }
      
      // Lake (if present)
      if (park.features.includes('lake')) {
        ctx.beginPath();
        ctx.ellipse(park.centroid.x, park.centroid.y, pw * 0.25, ph * 0.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#7dd3fc';
        ctx.fill();
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      
      // Park name at low zoom
      if (scale < LABEL_ZOOM_THRESHOLD) {
        ctx.fillStyle = '#166534';
        ctx.font = `bold ${Math.max(14, 18 / scale)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(park.name, park.centroid.x, park.centroid.y);
      }
    }
    
    // Amenities
    for (const amenity of society.amenities) {
      const [minX, minY, maxX, maxY] = amenity.bounds;
      const aw = maxX - minX;
      const ah = maxY - minY;
      
      // Building footprint
      ctx.fillStyle = '#e7e5e4';
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 2;
      ctx.fillRect(minX, minY, aw, ah);
      ctx.strokeRect(minX, minY, aw, ah);
      
      // Icon
      ctx.font = `${Math.max(20, 30 / scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(amenity.icon, amenity.centroid.x, amenity.centroid.y);
      
      // Name at low zoom
      if (scale < LABEL_ZOOM_THRESHOLD) {
        ctx.fillStyle = '#374151';
        ctx.font = `bold ${Math.max(10, 12 / scale)}px Inter, sans-serif`;
        ctx.fillText(amenity.name, amenity.centroid.x, amenity.centroid.y + 25 / scale);
      }
    }
    
    // Plots
    for (const plot of society.plots) {
      const isFiltered = filteredIds.has(plot.id);
      const isSelected = selectedPlot?.id === plot.id;
      const isHovered = hoveredPlot?.id === plot.id;
      
      if (!isFiltered && !isSelected) {
        ctx.globalAlpha = 0.4;
      }
      
      const [minX, minY, maxX, maxY] = plot.bounds;
      const pw = maxX - minX;
      const ph = maxY - minY;
      
      // Plot fill - soft beige with status tint
      let fillColor = '#fef7ed';
      if (plot.type === 'commercial') {
        fillColor = '#ede9fe';
      } else if (isSelected) {
        fillColor = '#dbeafe';
      } else if (isHovered) {
        fillColor = '#fef3c7';
      }
      
      ctx.fillStyle = fillColor;
      ctx.fillRect(minX, minY, pw, ph);
      
      // Plot outline
      ctx.strokeStyle = isSelected ? '#3b82f6' : isHovered ? '#f59e0b' : '#d6d3d1';
      ctx.lineWidth = isSelected ? 3 : isHovered ? 2 : 1;
      ctx.strokeRect(minX, minY, pw, ph);
      
      // Status dot (small, in corner) - scale with zoom
      const plotMinDim = Math.min(pw, ph);
      const dotSize = Math.min(Math.max(2, plotMinDim * 0.08), 8);
      ctx.beginPath();
      ctx.arc(minX + dotSize + 2, minY + dotSize + 2, dotSize, 0, Math.PI * 2);
      ctx.fillStyle = STATUS_COLORS[plot.status];
      ctx.fill();
      
      ctx.globalAlpha = 1;
    }
    
    // Plot labels (only at high zoom, with collision culling)
    if (scale >= LABEL_ZOOM_THRESHOLD) {
      ctx.fillStyle = '#374151';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const labeledCells = new Set<string>();
      const cellSize = 40 / scale;
      
      for (const plot of society.plots) {
        if (!filteredIds.has(plot.id) && selectedPlot?.id !== plot.id) continue;
        
        // Collision culling: skip if cell already has label
        const cellKey = `${Math.floor(plot.centroid.x / cellSize)},${Math.floor(plot.centroid.y / cellSize)}`;
        if (labeledCells.has(cellKey)) continue;
        labeledCells.add(cellKey);
        
        const [minX, minY, maxX, maxY] = plot.bounds;
        const pw = maxX - minX;
        const ph = maxY - minY;
        
        // Size font to fit in plot
        const maxFontSize = Math.min(pw * 0.4, ph * 0.3, 14);
        const fontSize = Math.max(8, maxFontSize);
        
        ctx.font = `bold ${fontSize}px Inter, sans-serif`;
        ctx.fillText(String(plot.number), plot.centroid.x, plot.centroid.y - 4);
        
        ctx.font = `${fontSize * 0.7}px Inter, sans-serif`;
        ctx.fillStyle = '#6b7280';
        ctx.fillText(formatArea(plot.marla), plot.centroid.x, plot.centroid.y + 8);
        ctx.fillStyle = '#374151';
      }
    }
    
    // Block names at low zoom
    if (scale < 0.3) {
      ctx.fillStyle = '#1f2937';
      ctx.font = `bold ${Math.max(24, 32 / scale)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const boulevard = society.roads.find(r => r.type === 'boulevard');
      const avenue = society.roads.find(r => r.type === 'avenue');
      if (boulevard && avenue) {
        const bx = boulevard.bounds.x + boulevard.bounds.w / 2;
        const ay = avenue.bounds.y + avenue.bounds.h / 2;
        
        ctx.fillText('Block A', bx / 2, (ay + society.bounds[3]) / 2);
        ctx.fillText('Block B', (bx + society.bounds[2]) / 2, (ay + society.bounds[3]) / 2);
        ctx.fillText('Block C', bx / 2, ay / 2);
        ctx.fillText('Block D', (bx + society.bounds[2]) / 2, ay / 2);
      }
    }
    
    ctx.restore();
    
    // Scale bar
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(width - 130, height - 55, 115, 40, 8);
    ctx.fill();
    ctx.stroke();
    
    ctx.fillStyle = '#374151';
    ctx.fillRect(width - 120, height - 42, 90, 5);
    
    const realFeet = Math.round(90 / scale);
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${realFeet} ft`, width - 75, height - 25);
    
    // Compass
    ctx.save();
    ctx.translate(50, height - 50);
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(6, -8);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fillStyle = '#e5e7eb';
    ctx.fill();
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#374151';
    ctx.fillText('N', 0, -28);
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
        return plot;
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
  
  const handleMouseUp = () => setIsDragging(false);
  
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
  const reset = () => {
    if (society && size.width > 0) {
      const padding = 80;
      const scaleX = (size.width - padding * 2) / society.bounds[2];
      const scaleY = (size.height - padding * 2) / society.bounds[3];
      setTransform({ x: 0, y: 0, scale: Math.min(scaleX, scaleY, 0.5) });
    }
  };
  
  return (
    <div ref={containerRef} className="h-full w-full relative">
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
      
      <div className="absolute top-4 right-4 flex flex-col gap-1 bg-white/95 backdrop-blur-sm rounded-xl shadow-lg p-1.5">
        <button onClick={zoomIn} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom in">
          <ZoomIn className="w-5 h-5 text-gray-600" />
        </button>
        <button onClick={zoomOut} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom out">
          <ZoomOut className="w-5 h-5 text-gray-600" />
        </button>
        <div className="w-full h-px bg-gray-200" />
        <button onClick={reset} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Fit to view">
          <Maximize2 className="w-5 h-5 text-gray-600" />
        </button>
      </div>
    </div>
  );
}
