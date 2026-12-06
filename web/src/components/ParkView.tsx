'use client';

import { useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text, Line } from '@react-three/drei';
import { useStore, PlotFeature, STATUS_COLORS } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

const SCALE = 0.012;

function TreeCanopy({ position, size = 0.18 }: { position: [number, number, number]; size?: number }) {
  const hue = 128 + Math.random() * 18;
  const sat = 55 + Math.random() * 15;
  const light = 48 + Math.random() * 12;
  
  return (
    <group position={position}>
      <mesh position={[0, size * 0.3, 0]} castShadow>
        <sphereGeometry args={[size, 14, 14]} />
        <meshStandardMaterial color={`hsl(${hue}, ${sat}%, ${light}%)`} roughness={0.85} />
      </mesh>
      {Math.random() > 0.35 && (
        <mesh position={[size * 0.35, size * 0.15, size * 0.15]} castShadow>
          <sphereGeometry args={[size * 0.55, 10, 10]} />
          <meshStandardMaterial color={`hsl(${hue + 4}, ${sat - 3}%, ${light + 4}%)`} roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}

function FlowerBed({ position, radius = 0.12 }: { position: [number, number, number]; radius?: number }) {
  const flowers = useMemo(() => {
    const f: { pos: [number, number, number]; color: string }[] = [];
    const count = Math.floor(radius * 35);
    const colors = ['#f472b6', '#fb923c', '#fbbf24', '#a78bfa', '#f87171', '#34d399'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      f.push({
        pos: [Math.cos(angle) * r, 0.008, Math.sin(angle) * r],
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    return f;
  }, [radius]);
  
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 24]} />
        <meshStandardMaterial color="#4ade80" roughness={1} />
      </mesh>
      {flowers.map((f, i) => (
        <mesh key={i} position={f.pos}>
          <sphereGeometry args={[0.006, 6, 6]} />
          <meshStandardMaterial color={f.color} />
        </mesh>
      ))}
    </group>
  );
}

function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.035, 0]} castShadow>
        <boxGeometry args={[0.12, 0.012, 0.04]} />
        <meshStandardMaterial color="#a3a3a3" />
      </mesh>
      <mesh position={[-0.05, 0.017, 0]} castShadow>
        <boxGeometry args={[0.008, 0.035, 0.035]} />
        <meshStandardMaterial color="#737373" />
      </mesh>
      <mesh position={[0.05, 0.017, 0]} castShadow>
        <boxGeometry args={[0.008, 0.035, 0.035]} />
        <meshStandardMaterial color="#737373" />
      </mesh>
    </group>
  );
}

function GravelPath() {
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.9, 0.003, 0),
      new THREE.Vector3(-0.45, 0.003, 0.22),
      new THREE.Vector3(0, 0.003, 0.12),
      new THREE.Vector3(0.45, 0.003, -0.08),
      new THREE.Vector3(0.9, 0.003, 0),
    ]);
  }, []);
  
  const tubeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 35, 0.032, 8, false);
  }, [curve]);
  
  return (
    <mesh geometry={tubeGeometry} receiveShadow>
      <meshStandardMaterial color="#d4d4d4" roughness={1} />
    </mesh>
  );
}

function ParkLawn() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[2, 1.4]} />
        <meshStandardMaterial color="#86efac" roughness={1} />
      </mesh>
      <Text
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.08}
        color="#059669"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        RESERVE
      </Text>
    </group>
  );
}

function Road({ position, width = 0.22, length = 3.5 }: { position: [number, number, number]; width?: number; length?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={[length, width]} />
      <meshStandardMaterial color="#9ca3af" roughness={1} />
    </mesh>
  );
}

function PlotTile({ plot, offsetX, offsetY, onClick }: { 
  plot: PlotFeature; 
  offsetX: number;
  offsetY: number;
  onClick: () => void 
}) {
  const { selectedPlot } = useStore();
  const isSelected = selectedPlot?.properties.id === plot.properties.id;
  
  const [cx, cy] = plot.properties.centroid;
  const x = (cx - offsetX) * SCALE;
  const z = (cy - offsetY) * SCALE;
  
  const bounds = plot.properties.bounds;
  const width = Math.max(Math.abs(bounds[2] - bounds[0]) * SCALE, 0.12);
  const height = Math.max(Math.abs(bounds[3] - bounds[1]) * SCALE, 0.1);
  
  const plotNumber = plot.properties.verified ? String(plot.properties.plot_no) : '?';
  const areaLabel = `${plot.properties.area_marla.toFixed(0)}M`;
  
  const outlinePoints: [number, number, number][] = [
    [-width/2, 0.004, -height/2],
    [width/2, 0.004, -height/2],
    [width/2, 0.004, height/2],
    [-width/2, 0.004, height/2],
    [-width/2, 0.004, -height/2],
  ];
  
  return (
    <group position={[x, 0, z]} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial 
          color={isSelected ? '#DCEBFF' : '#fef3c7'} 
          roughness={0.9}
        />
      </mesh>
      
      <Line points={outlinePoints} color="#d4d4d4" lineWidth={1} />
      
      <Text
        position={[0, 0.008, -0.012]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.025}
        color="#525252"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {plotNumber}
      </Text>
      <Text
        position={[0, 0.008, 0.015]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.015}
        color="#737373"
        anchorX="center"
        anchorY="middle"
      >
        {areaLabel}
      </Text>
      
      <mesh position={[width * 0.35, 0.01, -height * 0.35]}>
        <sphereGeometry args={[0.007, 10, 10]} />
        <meshStandardMaterial color={STATUS_COLORS[plot.properties.status] || '#6b7280'} />
      </mesh>
    </group>
  );
}

function ParkScene() {
  const { data, setSelectedPlot } = useStore();
  
  const { nearbyPlots, offsetX, offsetY } = useMemo(() => {
    if (!data) return { nearbyPlots: [], offsetX: 1000, offsetY: 700 };
    
    const park = data.features.find(f => f.properties.type === 'park');
    if (!park) return { nearbyPlots: data.features.slice(0, 16), offsetX: 1000, offsetY: 700 };
    
    const [pcx, pcy] = park.properties.centroid;
    
    const nearby = data.features
      .filter(f => f.properties.type !== 'park')
      .map(f => ({
        plot: f,
        dist: Math.hypot(f.properties.centroid[0] - pcx, f.properties.centroid[1] - pcy),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 18)
      .map(p => p.plot);
    
    return { nearbyPlots: nearby, offsetX: pcx, offsetY: pcy };
  }, [data]);
  
  const treePositions = useMemo(() => {
    const positions: [number, number, number][] = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 0.55 + Math.random() * 0.15;
      positions.push([
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
      ]);
    }
    return positions;
  }, []);
  
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight
        position={[4, 8, 4]}
        intensity={0.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.25} groundColor="#dcfce7" />
      
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#f0fdf4" roughness={1} />
      </mesh>
      
      <Road position={[0, 0, 1.1]} width={0.2} length={4} />
      <Road position={[0, 0, -1.1]} width={0.2} length={4} />
      <Road position={[1.6, 0, 0]} width={0.2} length={2.4} />
      <Road position={[-1.6, 0, 0]} width={0.2} length={2.4} />
      
      <ParkLawn />
      <GravelPath />
      
      {treePositions.map((pos, i) => (
        <TreeCanopy key={i} position={pos} size={0.14 + Math.random() * 0.08} />
      ))}
      
      <FlowerBed position={[-0.4, 0, 0.25]} radius={0.1} />
      <FlowerBed position={[0.35, 0, -0.2]} radius={0.08} />
      
      <Bench position={[-0.25, 0, -0.4]} rotation={Math.PI / 5} />
      <Bench position={[0.3, 0, 0.35]} rotation={-Math.PI / 4} />
      
      {nearbyPlots.map((plot) => (
        <PlotTile 
          key={plot.properties.id} 
          plot={plot}
          offsetX={offsetX}
          offsetY={offsetY}
          onClick={() => setSelectedPlot(plot)}
        />
      ))}
      
      <OrbitControls
        makeDefault
        minPolarAngle={0.15}
        maxPolarAngle={Math.PI / 2.5}
        minDistance={1.2}
        maxDistance={6}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
        rotateSpeed={0.5}
      />
    </>
  );
}

function LoadingFallback() {
  return (
    <group>
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.2, 12, 12]} />
        <meshStandardMaterial color="#a7f3d0" />
      </mesh>
      <ambientLight intensity={0.5} />
    </group>
  );
}

export function ParkView() {
  return (
    <div className="h-full w-full relative bg-gradient-to-b from-emerald-100 via-emerald-50 to-white">
      <Canvas
        shadows
        camera={{ position: [0, 3.5, 2.5], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <ParkScene />
        </Suspense>
      </Canvas>
      
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm px-4 py-2 rounded-full shadow-md">
        <span className="text-sm font-medium text-gray-700">Park View</span>
        <span className="text-xs text-gray-500 ml-2">CKC Park &amp; Nearby Plots</span>
      </div>
      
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
