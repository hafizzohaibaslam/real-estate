'use client';

import { useMemo, Suspense, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, Line, Text, Environment } from '@react-three/drei';
import { useStore, Plot, STATUS_COLORS } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw, Focus } from 'lucide-react';

const SCALE = 0.01;
const CENTER_X = 1400;
const CENTER_Y = 1600;

const PASTEL_STATUS: Record<string, string> = {
  available: '#bbf7d0',
  reserved: '#fef08a',
  sold: '#fecaca',
  possession: '#bfdbfe',
};

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial color="#f1f5f9" />
    </mesh>
  );
}

function Road({ segments, width }: { segments: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>; width: number }) {
  return (
    <>
      {segments.map((seg, i) => {
        const dx = seg.end.x - seg.start.x;
        const dy = seg.end.y - seg.start.y;
        const length = Math.hypot(dx, dy) * SCALE;
        const angle = Math.atan2(dy, dx);
        const cx = ((seg.start.x + seg.end.x) / 2 - CENTER_X) * SCALE;
        const cy = ((seg.start.y + seg.end.y) / 2 - CENTER_Y) * SCALE;
        
        return (
          <group key={i} position={[cx, 0.001, cy]} rotation={[0, -angle, 0]}>
            <mesh receiveShadow>
              <boxGeometry args={[length, 0.02, width * SCALE]} />
              <meshStandardMaterial color="#94a3b8" roughness={1} />
            </mesh>
            <Line
              points={[[-length / 2, 0.015, 0], [length / 2, 0.015, 0]]}
              color="#ffffff"
              lineWidth={1}
              dashed
              dashSize={0.1}
              gapSize={0.15}
            />
          </group>
        );
      })}
    </>
  );
}

function PlotMesh({ plot, isSelected, isHovered, onClick, onHover }: {
  plot: Plot;
  isSelected: boolean;
  isHovered: boolean;
  onClick: () => void;
  onHover: (h: boolean) => void;
}) {
  const color = isSelected ? '#DCEBFF' : isHovered ? '#fef9c3' : PASTEL_STATUS[plot.status] || '#fef3c7';
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  const w = (plot.bounds[2] - plot.bounds[0]) * SCALE;
  const h = (plot.bounds[3] - plot.bounds[1]) * SCALE;
  
  return (
    <group position={[cx, 0.01, cy]}>
      <mesh
        receiveShadow
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(true); }}
        onPointerOut={() => onHover(false)}
      >
        <boxGeometry args={[w, 0.02, h]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Line
        points={[
          [-w/2, 0.015, -h/2], [w/2, 0.015, -h/2], [w/2, 0.015, h/2], [-w/2, 0.015, h/2], [-w/2, 0.015, -h/2]
        ]}
        color={isSelected ? '#3b82f6' : '#a3a3a3'}
        lineWidth={isSelected ? 2 : 1}
      />
    </group>
  );
}

function StatusPin({ plot, isSelected }: { plot: Plot; isSelected: boolean }) {
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  const color = isSelected ? '#3b82f6' : STATUS_COLORS[plot.status];
  
  return (
    <group position={[cx, 0.15, cy]}>
      <mesh>
        <sphereGeometry args={[0.04, 16, 16]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.03, 16, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Tree({ position, size = 0.15 }: { position: [number, number, number]; size?: number }) {
  const hue = 128 + Math.random() * 20;
  
  return (
    <group position={position}>
      <mesh position={[0, size * 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.02, size * 0.8, 6]} />
        <meshStandardMaterial color="#a3a3a3" />
      </mesh>
      <mesh position={[0, size, 0]} castShadow>
        <sphereGeometry args={[size * 0.6, 10, 10]} />
        <meshStandardMaterial color={`hsl(${hue}, 55%, 50%)`} />
      </mesh>
    </group>
  );
}

function House({ position, width, depth }: { position: [number, number, number]; width: number; depth: number }) {
  const h = 0.08 + Math.random() * 0.04;
  const hasRoof = Math.random() > 0.4;
  
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width * 0.7, h, depth * 0.7]} />
        <meshStandardMaterial color="#fafafa" />
      </mesh>
      {hasRoof && (
        <mesh position={[0, h + 0.015, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[Math.max(width, depth) * 0.5, 0.04, 4]} />
          <meshStandardMaterial color="#e5e5e5" />
        </mesh>
      )}
    </group>
  );
}

function Park({ park }: { park: { centroid: { x: number; y: number }; bounds: [number, number, number, number]; features: string[] } }) {
  const cx = (park.centroid.x - CENTER_X) * SCALE;
  const cy = (park.centroid.y - CENTER_Y) * SCALE;
  const w = (park.bounds[2] - park.bounds[0]) * SCALE;
  const h = (park.bounds[3] - park.bounds[1]) * SCALE;
  
  const hasLake = park.features.includes('lake');
  
  const trees = useMemo(() => {
    const t: [number, number, number][] = [];
    const count = Math.floor((w * h) * 20);
    for (let i = 0; i < count; i++) {
      t.push([
        cx + (Math.random() - 0.5) * w * 0.8,
        0,
        cy + (Math.random() - 0.5) * h * 0.8,
      ]);
    }
    return t;
  }, [cx, cy, w, h]);
  
  return (
    <group>
      <mesh position={[cx, 0.005, cy]} receiveShadow>
        <boxGeometry args={[w, 0.01, h]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>
      
      {hasLake && (
        <mesh position={[cx, 0.008, cy]} receiveShadow>
          <circleGeometry args={[Math.min(w, h) * 0.25, 32]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.8} />
        </mesh>
      )}
      
      {trees.map((pos, i) => (
        <Tree key={i} position={pos} size={0.1 + Math.random() * 0.08} />
      ))}
    </group>
  );
}

function Amenity({ amenity }: { amenity: { type: string; centroid: { x: number; y: number }; bounds: [number, number, number, number] } }) {
  const cx = (amenity.centroid.x - CENTER_X) * SCALE;
  const cy = (amenity.centroid.y - CENTER_Y) * SCALE;
  const w = (amenity.bounds[2] - amenity.bounds[0]) * SCALE;
  const h = (amenity.bounds[3] - amenity.bounds[1]) * SCALE;
  
  const isMosque = amenity.type === 'mosque';
  const isGate = amenity.type === 'gate';
  
  return (
    <group position={[cx, 0, cy]}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.8, 0.16, h * 0.8]} />
        <meshStandardMaterial color="#f5f5f5" />
      </mesh>
      
      {isMosque && (
        <>
          <mesh position={[0, 0.22, 0]} castShadow>
            <sphereGeometry args={[w * 0.25, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#22c55e" />
          </mesh>
          <mesh position={[w * 0.3, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
            <meshStandardMaterial color="#f5f5f5" />
          </mesh>
        </>
      )}
      
      {isGate && (
        <>
          <mesh position={[-w * 0.4, 0.2, 0]} castShadow>
            <boxGeometry args={[0.1, 0.4, 0.1]} />
            <meshStandardMaterial color="#a3a3a3" />
          </mesh>
          <mesh position={[w * 0.4, 0.2, 0]} castShadow>
            <boxGeometry args={[0.1, 0.4, 0.1]} />
            <meshStandardMaterial color="#a3a3a3" />
          </mesh>
          <mesh position={[0, 0.35, 0]} castShadow>
            <boxGeometry args={[w * 0.9, 0.08, 0.15]} />
            <meshStandardMaterial color="#a3a3a3" />
          </mesh>
        </>
      )}
    </group>
  );
}

function CameraController() {
  const { cameraTarget, selectedPlot } = useStore();
  const { camera } = useThree();
  const targetRef = useRef(new THREE.Vector3());
  
  useFrame(() => {
    if (selectedPlot) {
      const cx = (selectedPlot.centroid.x - CENTER_X) * SCALE;
      const cy = (selectedPlot.centroid.y - CENTER_Y) * SCALE;
      targetRef.current.set(cx, 0, cy);
    }
  });
  
  return null;
}

function Scene() {
  const { society, getFilteredPlots, selectedPlot, hoveredPlot, setSelectedPlot, setHoveredPlot } = useStore();
  
  if (!society) return null;
  
  const plots = getFilteredPlots();
  const plotIds = new Set(plots.map(p => p.id));
  
  const houses = useMemo(() => {
    return society.plots
      .filter(p => (p.status === 'sold' || p.status === 'possession') && p.type === 'residential')
      .map(p => ({
        position: [(p.centroid.x - CENTER_X) * SCALE, 0, (p.centroid.y - CENTER_Y) * SCALE] as [number, number, number],
        width: (p.bounds[2] - p.bounds[0]) * SCALE,
        depth: (p.bounds[3] - p.bounds[1]) * SCALE,
      }));
  }, [society.plots]);
  
  const roadTrees = useMemo(() => {
    const trees: [number, number, number][] = [];
    for (const road of society.roads) {
      if (road.type !== 'boulevard' && road.type !== 'avenue') continue;
      
      for (const seg of road.segments) {
        const dx = seg.end.x - seg.start.x;
        const dy = seg.end.y - seg.start.y;
        const length = Math.hypot(dx, dy);
        const steps = Math.floor(length / 50);
        
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = seg.start.x + dx * t;
          const y = seg.start.y + dy * t;
          const offset = (road.width / 2 + 15) * SCALE;
          
          const perpX = -dy / length * offset;
          const perpY = dx / length * offset;
          
          trees.push([
            (x - CENTER_X) * SCALE + perpX,
            0,
            (y - CENTER_Y) * SCALE + perpY,
          ]);
          trees.push([
            (x - CENTER_X) * SCALE - perpX,
            0,
            (y - CENTER_Y) * SCALE - perpY,
          ]);
        }
      }
    }
    return trees;
  }, [society.roads]);
  
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[20, 30, 20]}
        intensity={0.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={100}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.3} groundColor="#dcfce7" />
      
      <Ground />
      
      {society.roads.map(road => (
        <Road key={road.id} segments={road.segments} width={road.width} />
      ))}
      
      {society.parks.map(park => (
        <Park key={park.id} park={park} />
      ))}
      
      {society.amenities.map(amenity => (
        <Amenity key={amenity.id} amenity={amenity} />
      ))}
      
      {society.plots.map(plot => (
        <PlotMesh
          key={plot.id}
          plot={plot}
          isSelected={selectedPlot?.id === plot.id}
          isHovered={hoveredPlot?.id === plot.id}
          onClick={() => setSelectedPlot(plot)}
          onHover={(h) => setHoveredPlot(h ? plot : null)}
        />
      ))}
      
      {society.plots.filter(p => plotIds.has(p.id)).slice(0, 300).map(plot => (
        <StatusPin key={plot.id} plot={plot} isSelected={selectedPlot?.id === plot.id} />
      ))}
      
      {houses.slice(0, 200).map((h, i) => (
        <House key={i} position={h.position} width={h.width} depth={h.depth} />
      ))}
      
      {roadTrees.slice(0, 400).map((pos, i) => (
        <Tree key={i} position={pos} size={0.12 + Math.random() * 0.05} />
      ))}
      
      <CameraController />
      
      <OrbitControls
        makeDefault
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.2}
        minDistance={3}
        maxDistance={40}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
      />
      
      <Sky sunPosition={[100, 50, 100]} />
    </>
  );
}

function LoadingFallback() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <ambientLight intensity={0.5} />
    </group>
  );
}

export function Model3DView() {
  return (
    <div className="h-full w-full relative bg-gradient-to-b from-sky-200 via-sky-100 to-white">
      <Canvas
        shadows
        camera={{ position: [15, 20, 15], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <Scene />
        </Suspense>
      </Canvas>
      
      <div className="absolute top-4 right-4 flex flex-col gap-1 bg-white/90 backdrop-blur-sm rounded-xl shadow-lg p-1.5">
        <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom in">
          <ZoomIn className="w-5 h-5 text-gray-600" />
        </button>
        <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Zoom out">
          <ZoomOut className="w-5 h-5 text-gray-600" />
        </button>
        <div className="w-full h-px bg-gray-200" />
        <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Reset view">
          <RotateCcw className="w-5 h-5 text-gray-600" />
        </button>
      </div>
    </div>
  );
}
