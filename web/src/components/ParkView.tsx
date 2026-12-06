'use client';

import { useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text, Line, Sky } from '@react-three/drei';
import { useStore, STATUS_COLORS, formatArea } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

const SCALE = 0.012;

function TreeCanopy({ position, size = 0.18 }: { position: [number, number, number]; size?: number }) {
  const hue = 128 + Math.random() * 18;
  const sat = 50 + Math.random() * 20;
  const light = 45 + Math.random() * 15;
  
  return (
    <group position={position}>
      <mesh position={[0, size * 0.3, 0]} castShadow>
        <sphereGeometry args={[size, 14, 14]} />
        <meshStandardMaterial color={`hsl(${hue}, ${sat}%, ${light}%)`} roughness={0.85} />
      </mesh>
      {Math.random() > 0.4 && (
        <mesh position={[size * 0.3, size * 0.15, size * 0.15]} castShadow>
          <sphereGeometry args={[size * 0.5, 10, 10]} />
          <meshStandardMaterial color={`hsl(${hue + 5}, ${sat - 5}%, ${light + 5}%)`} roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}

function FlowerBed({ position, radius = 0.12 }: { position: [number, number, number]; radius?: number }) {
  const flowers = useMemo(() => {
    const f: { pos: [number, number, number]; color: string }[] = [];
    const count = Math.floor(radius * 40);
    const colors = ['#f472b6', '#fb923c', '#fbbf24', '#a78bfa', '#f87171', '#34d399'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      f.push({
        pos: [Math.cos(angle) * r, 0.01, Math.sin(angle) * r],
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
          <sphereGeometry args={[0.008, 6, 6]} />
          <meshStandardMaterial color={f.color} />
        </mesh>
      ))}
    </group>
  );
}

function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <boxGeometry args={[0.15, 0.015, 0.05]} />
        <meshStandardMaterial color="#a3a3a3" />
      </mesh>
      <mesh position={[-0.06, 0.02, 0]} castShadow>
        <boxGeometry args={[0.01, 0.04, 0.045]} />
        <meshStandardMaterial color="#737373" />
      </mesh>
      <mesh position={[0.06, 0.02, 0]} castShadow>
        <boxGeometry args={[0.01, 0.04, 0.045]} />
        <meshStandardMaterial color="#737373" />
      </mesh>
    </group>
  );
}

function Playground({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.15, 0.16, 0.08]} />
        <meshStandardMaterial color="#f97316" />
      </mesh>
      <mesh position={[0.12, 0.05, 0]} castShadow rotation={[0, 0, -0.3]}>
        <boxGeometry args={[0.2, 0.02, 0.06]} />
        <meshStandardMaterial color="#fbbf24" />
      </mesh>
    </group>
  );
}

function GravelPath() {
  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.2, 0.005, 0),
      new THREE.Vector3(-0.6, 0.005, 0.3),
      new THREE.Vector3(0, 0.005, 0.15),
      new THREE.Vector3(0.6, 0.005, -0.1),
      new THREE.Vector3(1.2, 0.005, 0),
    ]);
  }, []);
  
  const tubeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 40, 0.04, 8, false);
  }, [curve]);
  
  return (
    <mesh geometry={tubeGeometry} receiveShadow>
      <meshStandardMaterial color="#d4d4d4" roughness={1} />
    </mesh>
  );
}

function Lake({ position, radius }: { position: [number, number, number]; radius: number }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[radius, 32]} />
      <meshStandardMaterial color="#7dd3fc" transparent opacity={0.85} />
    </mesh>
  );
}

function ParkLawn() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[2.8, 2]} />
        <meshStandardMaterial color="#86efac" roughness={1} />
      </mesh>
      <Text
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.1}
        color="#059669"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        CENTRAL PARK
      </Text>
    </group>
  );
}

function Road({ position, width = 0.25, length = 5 }: { position: [number, number, number]; width?: number; length?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={[length, width]} />
      <meshStandardMaterial color="#94a3b8" roughness={1} />
    </mesh>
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
  
  const width = Math.max((plot.bounds[2] - plot.bounds[0]) * SCALE, 0.15);
  const height = Math.max((plot.bounds[3] - plot.bounds[1]) * SCALE, 0.12);
  
  const plotNumber = String(plot.number);
  const areaLabel = `${plot.marla}M`;
  
  return (
    <group position={[x, 0, z]} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial 
          color={isSelected ? '#DCEBFF' : '#fef3c7'} 
          roughness={0.9}
        />
      </mesh>
      
      <Line
        points={[
          [-width/2, 0.005, -height/2],
          [width/2, 0.005, -height/2],
          [width/2, 0.005, height/2],
          [-width/2, 0.005, height/2],
          [-width/2, 0.005, -height/2],
        ]}
        color={isSelected ? '#3b82f6' : '#d4d4d4'}
        lineWidth={isSelected ? 2 : 1}
      />
      
      <Text
        position={[0, 0.01, -0.02]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.03}
        color="#374151"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {plotNumber}
      </Text>
      <Text
        position={[0, 0.01, 0.025]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.02}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        {areaLabel}
      </Text>
      
      <mesh position={[width * 0.35, 0.015, -height * 0.35]}>
        <sphereGeometry args={[0.01, 10, 10]} />
        <meshStandardMaterial color={STATUS_COLORS[plot.status] || '#6b7280'} />
      </mesh>
    </group>
  );
}

function ParkScene() {
  const { society, setSelectedPlot } = useStore();
  
  const { nearbyPlots, park, offsetX, offsetY } = useMemo(() => {
    if (!society) return { nearbyPlots: [], park: null, offsetX: 1400, offsetY: 1600 };
    
    const centralPark = society.parks.find(p => p.name.includes('Central'));
    if (!centralPark) return { nearbyPlots: [], park: null, offsetX: 1400, offsetY: 1600 };
    
    const nearby = society.plots
      .map(p => ({
        plot: p,
        dist: Math.hypot(p.centroid.x - centralPark.centroid.x, p.centroid.y - centralPark.centroid.y),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 24)
      .map(p => p.plot);
    
    return { 
      nearbyPlots: nearby, 
      park: centralPark,
      offsetX: centralPark.centroid.x, 
      offsetY: centralPark.centroid.y 
    };
  }, [society]);
  
  const treePositions = useMemo(() => {
    const positions: [number, number, number][] = [];
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2 + Math.random() * 0.2;
      const radius = 0.7 + Math.random() * 0.2;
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
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[6, 12, 6]}
        intensity={0.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.3} groundColor="#dcfce7" />
      
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#f0fdf4" roughness={1} />
      </mesh>
      
      <Road position={[0, 0, 1.5]} width={0.25} length={5} />
      <Road position={[0, 0, -1.5]} width={0.25} length={5} />
      <Road position={[2, 0, 0]} width={0.25} length={3.5} />
      <Road position={[-2, 0, 0]} width={0.25} length={3.5} />
      
      <ParkLawn />
      <GravelPath />
      <Lake position={[0.3, 0.003, -0.3]} radius={0.25} />
      
      {treePositions.map((pos, i) => (
        <TreeCanopy key={i} position={pos} size={0.14 + Math.random() * 0.08} />
      ))}
      
      <FlowerBed position={[-0.5, 0, 0.35]} radius={0.12} />
      <FlowerBed position={[0.45, 0, 0.4]} radius={0.1} />
      <FlowerBed position={[-0.3, 0, -0.5]} radius={0.08} />
      
      <Bench position={[-0.35, 0, -0.6]} rotation={Math.PI / 5} />
      <Bench position={[0.4, 0, 0.55]} rotation={-Math.PI / 4} />
      <Bench position={[0.7, 0, -0.2]} rotation={Math.PI / 2} />
      
      <Playground position={[-0.6, 0, 0.6]} />
      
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
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.3}
        minDistance={1.5}
        maxDistance={8}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
      />
      
      <Sky sunPosition={[80, 40, 80]} />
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
    <div className="h-full w-full relative bg-gradient-to-b from-emerald-100 via-emerald-50 to-white">
      <Canvas
        shadows
        camera={{ position: [0, 4.5, 3.5], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <ParkScene />
        </Suspense>
      </Canvas>
      
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm px-5 py-2.5 rounded-full shadow-lg">
        <span className="font-medium text-gray-900">Park View</span>
        <span className="text-sm text-gray-500 ml-2">Sapphire Central Park</span>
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
