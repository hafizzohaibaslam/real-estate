'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { useStore, PlotFeature, STATUS_COLORS } from '@/store/plotStore';
import { ZoomIn, ZoomOut, Maximize, RotateCcw } from 'lucide-react';

const MIN_ZOOM_FOR_PINS = 0.4;
const PIN_BASE_SIZE = 4;

export function MasterplanView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  
  const { data, getFilteredPlots, selectedPlot, hoveredPlot, setSelectedPlot, setHoveredPlot } = useStore();
  
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imageLoaded, setImageLoaded] = useState(false);

  const plots = getFilteredPlots();
  const imgWidth = data?.metadata.image.width || 2000;
  const imgHeight = data?.metadata.image.height || 1400;

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageLoaded(true);
      
      if (containerRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const containerHeight = containerRef.current.clientHeight;
        const scaleX = containerWidth / imgWidth;
        const scaleY = containerHeight / imgHeight;
        const initialScale = Math.min(scaleX, scaleY) * 0.95;
        
        setTransform({
          x: (containerWidth - imgWidth * initialScale) / 2,
          y: (containerHeight - imgHeight * initialScale) / 2,
          scale: initialScale,
        });
      }
    };
    img.src = '/data/masterplan.png';
  }, [imgWidth, imgHeight]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const img = imageRef.current;
    
    if (!canvas || !ctx || !img || !imageLoaded) return;
    
    const container = containerRef.current;
    if (container) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    }
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.scale(transform.scale, transform.scale);
    
    ctx.drawImage(img, 0, 0, imgWidth, imgHeight);
    
    plots.forEach((plot) => {
      const coords = plot.geometry.coordinates[0];
      const isSelected = selectedPlot?.properties.id === plot.properties.id;
      const isHovered = hoveredPlot?.properties.id === plot.properties.id;
      
      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.moveTo(coords[0][0], coords[0][1]);
        for (let i = 1; i < coords.length; i++) {
          ctx.lineTo(coords[i][0], coords[i][1]);
        }
        ctx.closePath();
        
        if (isSelected) {
          ctx.fillStyle = 'rgba(220, 235, 255, 0.5)';
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2.5 / transform.scale;
        } else {
          ctx.fillStyle = 'rgba(220, 235, 255, 0.3)';
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 1.5 / transform.scale;
        }
        
        ctx.fill();
        ctx.stroke();
      }
    });
    
    const showPins = transform.scale >= MIN_ZOOM_FOR_PINS;
    
    if (showPins) {
      const pinSize = Math.max(2, Math.min(6, PIN_BASE_SIZE / Math.sqrt(transform.scale)));
      
      plots.forEach((plot) => {
        const [cx, cy] = plot.properties.centroid;
        const status = plot.properties.status;
        const pinColor = STATUS_COLORS[status] || '#6b7280';
        const isSelected = selectedPlot?.properties.id === plot.properties.id;
        
        const radius = isSelected ? (pinSize + 1) / transform.scale : pinSize / transform.scale;
        
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 1 / transform.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = pinColor;
        ctx.fill();
      });
    }
    
    ctx.restore();
  }, [transform, plots, selectedPlot, hoveredPlot, imageLoaded, imgWidth, imgHeight]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const handleResize = () => draw();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [draw]);

  const screenToImage = useCallback((screenX: number, screenY: number): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    
    const rect = canvas.getBoundingClientRect();
    const x = (screenX - rect.left - transform.x) / transform.scale;
    const y = (screenY - rect.top - transform.y) / transform.scale;
    return [x, y];
  }, [transform]);

  const findPlotAtPoint = useCallback((x: number, y: number): PlotFeature | null => {
    for (const plot of plots) {
      const coords = plot.geometry.coordinates[0];
      if (isPointInPolygon(x, y, coords)) {
        return plot;
      }
    }
    return null;
  }, [plots]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging) {
      setTransform((prev) => ({
        ...prev,
        x: prev.x + e.movementX,
        y: prev.y + e.movementY,
      }));
      return;
    }
    
    const [x, y] = screenToImage(e.clientX, e.clientY);
    const plot = findPlotAtPoint(x, y);
    setHoveredPlot(plot);
  }, [isDragging, screenToImage, findPlotAtPoint, setHoveredPlot]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
    }
  }, []);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    const dx = Math.abs(e.clientX - dragStart.x);
    const dy = Math.abs(e.clientY - dragStart.y);
    
    if (dx < 5 && dy < 5) {
      const [x, y] = screenToImage(e.clientX, e.clientY);
      const plot = findPlotAtPoint(x, y);
      setSelectedPlot(plot);
    }
    setIsDragging(false);
  }, [dragStart, screenToImage, findPlotAtPoint, setSelectedPlot]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.1, Math.min(10, transform.scale * delta));
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    setTransform((prev) => ({
      scale: newScale,
      x: mouseX - (mouseX - prev.x) * (newScale / prev.scale),
      y: mouseY - (mouseY - prev.y) * (newScale / prev.scale),
    }));
  }, [transform.scale]);

  const handleZoom = (factor: number) => {
    const container = containerRef.current;
    if (!container) return;
    
    const centerX = container.clientWidth / 2;
    const centerY = container.clientHeight / 2;
    const newScale = Math.max(0.1, Math.min(10, transform.scale * factor));
    
    setTransform((prev) => ({
      scale: newScale,
      x: centerX - (centerX - prev.x) * (newScale / prev.scale),
      y: centerY - (centerY - prev.y) * (newScale / prev.scale),
    }));
  };

  const handleReset = () => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.clientWidth;
      const containerHeight = containerRef.current.clientHeight;
      const scaleX = containerWidth / imgWidth;
      const scaleY = containerHeight / imgHeight;
      const initialScale = Math.min(scaleX, scaleY) * 0.95;
      
      setTransform({
        x: (containerWidth - imgWidth * initialScale) / 2,
        y: (containerHeight - imgHeight * initialScale) / 2,
        scale: initialScale,
      });
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div ref={containerRef} className="h-full w-full relative bg-slate-50">
      <canvas
        ref={canvasRef}
        className={`w-full h-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { setIsDragging(false); setHoveredPlot(null); }}
        onWheel={handleWheel}
      />
      
      <div className="absolute top-4 right-4 flex flex-col gap-1 bg-white rounded-xl shadow-lg p-1.5">
        <button
          onClick={() => handleZoom(1.5)}
          className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          title="Zoom in"
        >
          <ZoomIn className="w-5 h-5 text-gray-600" />
        </button>
        <button
          onClick={() => handleZoom(0.67)}
          className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          title="Zoom out"
        >
          <ZoomOut className="w-5 h-5 text-gray-600" />
        </button>
        <div className="w-full h-px bg-gray-100" />
        <button
          onClick={handleReset}
          className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          title="Reset view"
        >
          <RotateCcw className="w-5 h-5 text-gray-600" />
        </button>
        <button
          onClick={toggleFullscreen}
          className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          title="Fullscreen"
        >
          <Maximize className="w-5 h-5 text-gray-600" />
        </button>
      </div>
    </div>
  );
}

function isPointInPolygon(x: number, y: number, polygon: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1];
    const xj = polygon[j][0], yj = polygon[j][1];
    
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}
