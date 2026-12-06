'use client';

import { useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text, Line, Sky } from '@react-three/drei';
import { useStore, STATUS_COLORS, formatArea } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

const SCALE = 0.01;

function Tree({ position, species = 0, scale = 1 }: { position: [number, number, number]; species?: number; scale?: number }) {
  const hues = [128, 135, 140];
  const hue = hues[species % 3];
  const s = 0.12 * scale;
  
  return (
    <group position={position} rotation={[0, Math.random() * Math.PI * 2, 0]}>
      <mesh position={[0, s * 0.5, 0]} castShadow>
        <cylinderGeometry args={[s * 0.06, s * 0.08, s, 6]} />
        <meshStandardMaterial color="#8b7355" />
      </mesh>
      
      {species === 0 && (
        <mesh position={[0, s * 1.3, 0]} castShadow>
          <sphereGeometry args={[s * 0.8, 12, 12]} />
          <meshStandardMaterial color={`hsl(${hue}, 55%, 38%)`} />
        </mesh>
      )}
      {species === 1 && (
        <mesh position={[0, s * 1.4, 0]} castShadow>
          <coneGeometry args={[s * 0.6, s * 1.4, 8]} />
          <meshStandardMaterial color={`hsl(${hue}, 50%, 32%)`} />
        </mesh>
      )}
      {species === 2 && (
        <group position={[0, s * 1.1, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[s * 0.6, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue}, 48%, 40%)`} />
          </mesh>
          <mesh position={[s * 0.4, s * 0.2, 0.1]} castShadow>
            <sphereGeometry args={[s * 0.45, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue + 5}, 52%, 42%)`} />
          </mesh>
          <mesh position={[-s * 0.3, s * 0.1, s * 0.3]} castShadow>
            <sphereGeometry args={[s * 0.4, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue - 3}, 50%, 36%)`} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function FlowerBed({ position, radius = 0.15, flowerColor = '#f472b6' }: { position: [number, number, number]; radius?: number; flowerColor?: string }) {
  const flowers = useMemo(() => {
    const f: { pos: [number, number, number]; color: string; size: number }[] = [];
    const count = Math.floor(radius * 80);
    const colors = ['#f472b6', '#fb923c', '#fbbf24', '#a78bfa', '#f87171', '#34d399', '#f9a8d4', '#fcd34d'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * radius * 0.9;
      f.push({
        pos: [Math.cos(angle) * r, 0.015 + Math.random() * 0.01, Math.sin(angle) * r],
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 0.008 + Math.random() * 0.006,
      });
    }
    return f;
  }, [radius]);
  
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 24]} />
        <meshStandardMaterial color="#365314" roughness={0.9} />
      </mesh>
      {flowers.map((f, i) => (
        <mesh key={i} position={f.pos}>
          <sphereGeometry args={[f.size, 6, 6]} />
          <meshStandardMaterial color={f.color} />
        </mesh>
      ))}
    </group>
  );
}

function Hedge({ start, end, height = 0.08 }: { start: [number, number, number]; end: [number, number, number]; height?: number }) {
  const dx = end[0] - start[0];
  const dz = end[2] - start[2];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const cx = (start[0] + end[0]) / 2;
  const cz = (start[2] + end[2]) / 2;
  
  return (
    <mesh position={[cx, height / 2, cz]} rotation={[0, -angle, 0]} castShadow>
      <boxGeometry args={[length, height, 0.06]} />
      <meshStandardMaterial color="#166534" />
    </mesh>
  );
}

function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.045, 0]} castShadow>
        <boxGeometry args={[0.18, 0.015, 0.06]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
      <mesh position={[0, 0.065, -0.025]} castShadow>
        <boxGeometry args={[0.18, 0.04, 0.012]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
      {[-0.07, 0.07].map((x, i) => (
        <mesh key={i} position={[x, 0.022, 0]} castShadow>
          <boxGeometry args={[0.015, 0.045, 0.055]} />
          <meshStandardMaterial color="#57534e" />
        </mesh>
      ))}
    </group>
  );
}

function Playground({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Slide */}
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.2, 0.2, 0.08]} />
        <meshStandardMaterial color="#3b82f6" />
      </mesh>
      <mesh position={[0.15, 0.06, 0]} rotation={[0, 0, -0.4]} castShadow>
        <boxGeometry args={[0.25, 0.015, 0.07]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      
      {/* Swings */}
      <group position={[-0.25, 0, 0]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.2, 0.015, 0.08]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        {[-0.07, 0.07].map((x, i) => (
          <mesh key={i} position={[x, 0.075, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.15, 6]} />
            <meshStandardMaterial color="#57534e" />
          </mesh>
        ))}
        <mesh position={[0, 0.03, 0]} castShadow>
          <boxGeometry args={[0.05, 0.01, 0.03]} />
          <meshStandardMaterial color="#f59e0b" />
        </mesh>
      </group>
    </group>
  );
}

function Lake({ center, radiusX, radiusY }: { center: [number, number, number]; radiusX: number; radiusY: number }) {
  const shoreline = useMemo(() => {
    const points: [number, number, number][] = [];
    for (let i = 0; i <= 32; i++) {
      const angle = (i / 32) * Math.PI * 2;
      const wobble = 1 + Math.sin(angle * 4) * 0.08;
      points.push([
        center[0] + Math.cos(angle) * radiusX * wobble,
        0.015,
        center[2] + Math.sin(angle) * radiusY * wobble,
      ]);
    }
    return points;
  }, [center, radiusX, radiusY]);
  
  return (
    <group>
      <mesh position={center} rotation={[-Math.PI / 2, 0, 0]} receiveShadow scale={[radiusX, radiusY, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial color="#38bdf8" transparent opacity={0.85} />
      </mesh>
      <Line points={shoreline} color="#0ea5e9" lineWidth={2} />
      
      {/* Stones around shore */}
      {shoreline.filter((_, i) => i % 3 === 0).map((pt, i) => (
        <mesh key={i} position={[pt[0], 0.01, pt[2]]}>
          <sphereGeometry args={[0.015 + Math.random() * 0.01, 6, 6]} />
          <meshStandardMaterial color="#a8a29e" />
        </mesh>
      ))}
    </group>
  );
}

function JoggingTrack({ center, radiusX, radiusY }: { center: [number, number, number]; radiusX: number; radiusY: number }) {
  const path = useMemo(() => {
    const points: [number, number, number][] = [];
    for (let i = 0; i <= 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      points.push([
        center[0] + Math.cos(angle) * radiusX,
        0.012,
        center[2] + Math.sin(angle) * radiusY,
      ]);
    }
    return points;
  }, [center, radiusX, radiusY]);
  
  return (
    <>
      <Line points={path} color="#d6d3d1" lineWidth={8} />
      <Line points={path} color="#a8a29e" lineWidth={1} />
    </>
  );
}

function PakistaniHouse({ position, width, depth }: { position: [number, number, number]; width: number; depth: number }) {
  const h = 0.1;
  const w = width * 0.7;
  const d = depth * 0.7;
  
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      <mesh position={[0, h, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h * 2, d]} />
        <meshStandardMaterial color="#fafaf9" />
      </mesh>
      <mesh position={[0, h * 2 + 0.01, 0]} castShadow>
        <boxGeometry args={[w + 0.01, 0.015, d + 0.01]} />
        <meshStandardMaterial color="#d4d4d4" />
      </mesh>
    </group>
  );
}

function PlotTile({ plot, offsetX, offsetY, onClick }: { 
  plot: any; 
  offsetX: number;
  offsetY: number;
  onClick: () => void;
}) {
  const { selectedPlot } = useStore();
  const isSelected = selectedPlot?.id === plot.id;
  
  const x = (plot.centroid.x - offsetX) * SCALE;
  const z = (plot.centroid.y - offsetY) * SCALE;
  const width = Math.max((plot.bounds[2] - plot.bounds[0]) * SCALE, 0.12);
  const height = Math.max((plot.bounds[3] - plot.bounds[1]) * SCALE, 0.1);
  
  const hasSoldHouse = plot.status === 'sold' || plot.status === 'possession';
  
  return (
    <group position={[x, 0, z]} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color={isSelected ? '#dbeafe' : '#fef7ed'} />
      </mesh>
      
      <Line
        points={[
          [-width/2, 0.008, -height/2],
          [width/2, 0.008, -height/2],
          [width/2, 0.008, height/2],
          [-width/2, 0.008, height/2],
          [-width/2, 0.008, -height/2],
        ]}
        color={isSelected ? '#3b82f6' : '#d4d4d4'}
        lineWidth={isSelected ? 2 : 1}
      />
      
      {hasSoldHouse && (
        <PakistaniHouse position={[0, 0, 0]} width={width * 0.9} depth={height * 0.9} />
      )}
      
      <Text
        position={[0, hasSoldHouse ? 0.25 : 0.015, -0.015]}
        rotation={hasSoldHouse ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}
        fontSize={0.025}
        color="#374151"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {String(plot.number)}
      </Text>
      <Text
        position={[0, hasSoldHouse ? 0.22 : 0.015, 0.02]}
        rotation={hasSoldHouse ? [0, 0, 0] : [-Math.PI / 2, 0, 0]}
        fontSize={0.018}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        {formatArea(plot.marla)}
      </Text>
      
      <mesh position={[width * 0.4, 0.015, -height * 0.4]}>
        <sphereGeometry args={[0.012, 10, 10]} />
        <meshStandardMaterial color={STATUS_COLORS[plot.status] || '#6b7280'} />
      </mesh>
    </group>
  );
}

function ParkScene() {
  const { society, setSelectedPlot } = useStore();
  
  const { nearbyPlots, park, offsetX, offsetY } = useMemo(() => {
    if (!society) return { nearbyPlots: [], park: null, offsetX: 1200, offsetY: 1400 };
    
    const centralPark = society.parks.find(p => p.name.includes('Central'));
    if (!centralPark) return { nearbyPlots: [], park: null, offsetX: 1200, offsetY: 1400 };
    
    const nearby = society.plots
      .map(p => ({
        plot: p,
        dist: Math.hypot(p.centroid.x - centralPark.centroid.x, p.centroid.y - centralPark.centroid.y),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 32)
      .map(p => p.plot);
    
    return { 
      nearbyPlots: nearby, 
      park: centralPark,
      offsetX: centralPark.centroid.x, 
      offsetY: centralPark.centroid.y 
    };
  }, [society]);
  
  const trees = useMemo(() => {
    const t: { pos: [number, number, number]; species: number; scale: number }[] = [];
    for (let i = 0; i < 50; i++) {
      const angle = (i / 50) * Math.PI * 2 + Math.random() * 0.3;
      const radius = 0.8 + Math.random() * 0.4;
      t.push({
        pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        species: i % 3,
        scale: 0.9 + Math.random() * 0.4,
      });
    }
    // Some interior trees
    for (let i = 0; i < 15; i++) {
      t.push({
        pos: [(Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 0.8],
        species: Math.floor(Math.random() * 3),
        scale: 0.7 + Math.random() * 0.5,
      });
    }
    return t;
  }, []);
  
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[8, 15, 8]}
        intensity={0.75}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.3} groundColor="#86efac" color="#bfdbfe" />
      
      {/* Surrounding ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#f5f0e6" />
      </mesh>
      
      {/* Park grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[3, 2.2]} />
        <meshStandardMaterial color="#4ade80" />
      </mesh>
      
      {/* Jogging track */}
      <JoggingTrack center={[0, 0, 0]} radiusX={1.3} radiusY={0.95} />
      
      {/* Lake */}
      <Lake center={[0.3, 0, -0.2]} radiusX={0.4} radiusY={0.3} />
      
      {/* Flower beds */}
      <FlowerBed position={[-0.7, 0, 0.5]} radius={0.18} />
      <FlowerBed position={[0.8, 0, 0.6]} radius={0.15} />
      <FlowerBed position={[-0.5, 0, -0.6]} radius={0.12} />
      <FlowerBed position={[0.6, 0, -0.5]} radius={0.14} />
      
      {/* Hedges */}
      <Hedge start={[-1.4, 0, -1]} end={[-1.4, 0, 1]} />
      <Hedge start={[1.4, 0, -1]} end={[1.4, 0, 1]} />
      
      {/* Benches */}
      <Bench position={[-0.4, 0, -0.75]} rotation={Math.PI * 0.1} />
      <Bench position={[0.5, 0, 0.7]} rotation={-Math.PI * 0.15} />
      <Bench position={[1, 0, 0]} rotation={Math.PI / 2} />
      <Bench position={[-1, 0, 0.1]} rotation={-Math.PI / 2} />
      
      {/* Playground */}
      <Playground position={[-0.6, 0, 0.1]} />
      
      {/* Trees */}
      {trees.map((t, i) => (
        <Tree key={i} position={t.pos} species={t.species} scale={t.scale} />
      ))}
      
      {/* Park label */}
      <Text
        position={[0, 0.02, 0.9]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.08}
        color="#166534"
        anchorX="center"
        fontWeight="bold"
      >
        CENTRAL PARK
      </Text>
      
      {/* Roads */}
      {[1.5, -1.5].map((z, i) => (
        <mesh key={`road-h-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, z]} receiveShadow>
          <planeGeometry args={[5, 0.35]} />
          <meshStandardMaterial color="#57534e" />
        </mesh>
      ))}
      {[2, -2].map((x, i) => (
        <mesh key={`road-v-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.003, 0]} receiveShadow>
          <planeGeometry args={[0.35, 3.5]} />
          <meshStandardMaterial color="#57534e" />
        </mesh>
      ))}
      
      {/* Surrounding plots */}
      {nearbyPlots.map((plot) => (
        <PlotTile 
          key={plot.id} 
          plot={plot}
          offsetX={offsetX}
          offsetY={offsetY}
          onClick={() => setSelectedPlot(plot)}
        />
      ))}
      
      <OrbitControls
        makeDefault
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2.3}
        minDistance={1.5}
        maxDistance={8}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
      />
      
      <Sky sunPosition={[60, 50, 60]} rayleigh={0.4} />
      <fog attach="fog" args={['#e0f2fe', 6, 18]} />
    </>
  );
}

function LoadingFallback() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshStandardMaterial color="#a7f3d0" />
      </mesh>
      <ambientLight intensity={0.5} />
    </group>
  );
}

export function ParkView() {
  return (
    <div className="h-full w-full relative bg-gradient-to-b from-emerald-100 via-emerald-50 to-sky-50">
      <Canvas
        shadows
        camera={{ position: [0, 4, 4], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <ParkScene />
        </Suspense>
      </Canvas>
      
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm px-5 py-2.5 rounded-full shadow-lg">
        <span className="font-semibold text-gray-900">Park View</span>
        <span className="text-sm text-gray-500 ml-2">Sapphire Central Park</span>
      </div>
      
      <div className="absolute top-4 right-4 flex flex-col gap-1 bg-white/95 backdrop-blur-sm rounded-xl shadow-lg p-1.5">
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
