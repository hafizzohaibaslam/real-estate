'use client';

import { useMemo, Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import { useStore, PlotFeature, STATUS_COLORS } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

const PASTEL_STATUS_COLORS: Record<string, string> = {
  available: '#bbf7d0',
  reserved: '#fef08a',
  sold: '#fecaca',
  unavailable: '#e5e7eb',
  park: '#a7f3d0',
};

const SCALE = 0.005;
const OFFSET_X = 1000;
const OFFSET_Y = 700;

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
      <planeGeometry args={[25, 20]} />
      <meshStandardMaterial color="#f1f5f9" />
    </mesh>
  );
}

function PlotMesh({ plot, isSelected, isHovered, onClick, onHover }: {
  plot: PlotFeature;
  isSelected: boolean;
  isHovered: boolean;
  onClick: () => void;
  onHover: (hovered: boolean) => void;
}) {
  const coords = plot.geometry.coordinates[0];
  const status = plot.properties.status;
  
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo((coords[0][0] - OFFSET_X) * SCALE, (OFFSET_Y - coords[0][1]) * SCALE);
    for (let i = 1; i < coords.length; i++) {
      s.lineTo((coords[i][0] - OFFSET_X) * SCALE, (OFFSET_Y - coords[i][1]) * SCALE);
    }
    s.closePath();
    return s;
  }, [coords]);
  
  const color = isSelected ? '#DCEBFF' : isHovered ? '#e0f2fe' : PASTEL_STATUS_COLORS[status] || '#f3f4f6';
  
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.001, 0]}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      onPointerOver={(e) => { e.stopPropagation(); onHover(true); }}
      onPointerOut={() => onHover(false)}
      receiveShadow
    >
      <shapeGeometry args={[shape]} />
      <meshStandardMaterial color={color} side={THREE.DoubleSide} />
    </mesh>
  );
}

function PlotOutline({ plot }: { plot: PlotFeature }) {
  const coords = plot.geometry.coordinates[0];
  
  const points = useMemo(() => {
    return coords.map(([x, y]) => 
      [(x - OFFSET_X) * SCALE, 0.003, (y - OFFSET_Y) * SCALE] as [number, number, number]
    );
  }, [coords]);
  
  return (
    <Line
      points={[...points, points[0]]}
      color="#94a3b8"
      lineWidth={1}
    />
  );
}

function StatusPin({ plot, isSelected }: { plot: PlotFeature; isSelected: boolean }) {
  const [cx, cy] = plot.properties.centroid;
  const x = (cx - OFFSET_X) * SCALE;
  const z = (cy - OFFSET_Y) * SCALE;
  const color = isSelected ? '#3b82f6' : STATUS_COLORS[plot.properties.status] || '#6b7280';
  
  return (
    <group position={[x, 0.12, z]}>
      <mesh>
        <sphereGeometry args={[0.035, 16, 16]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.025, 16, 16]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Tree({ position, size = 0.12 }: { position: [number, number, number]; size?: number }) {
  const hue = 130 + Math.random() * 15;
  
  return (
    <group position={position}>
      <mesh position={[0, size * 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.015, size * 0.7, 6]} />
        <meshStandardMaterial color="#a1a1aa" />
      </mesh>
      <mesh position={[0, size * 0.9, 0]} castShadow>
        <sphereGeometry args={[size * 0.5, 10, 10]} />
        <meshStandardMaterial color={`hsl(${hue}, 65%, 55%)`} />
      </mesh>
    </group>
  );
}

function House({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.09, 0.09, 0.07]} />
        <meshStandardMaterial color="#fafafa" />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.055, 0.045, 4]} />
        <meshStandardMaterial color="#e5e5e5" />
      </mesh>
    </group>
  );
}

function InstancedTrees({ plots }: { plots: PlotFeature[] }) {
  const treeData = useMemo(() => {
    const trees: { pos: [number, number, number]; size: number }[] = [];
    
    plots.forEach((plot) => {
      if (plot.properties.type === 'park' || plot.properties.status === 'park') {
        const [cx, cy] = plot.properties.centroid;
        const baseX = (cx - OFFSET_X) * SCALE;
        const baseZ = (cy - OFFSET_Y) * SCALE;
        
        const count = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          trees.push({
            pos: [
              baseX + (Math.random() - 0.5) * 0.25,
              0,
              baseZ + (Math.random() - 0.5) * 0.25,
            ],
            size: 0.08 + Math.random() * 0.06,
          });
        }
      }
    });
    
    const roadTreeSpacing = 0.3;
    for (let x = -4; x <= 4; x += roadTreeSpacing) {
      if (Math.random() > 0.4) {
        trees.push({ pos: [x, 0, 3.2], size: 0.07 + Math.random() * 0.04 });
        trees.push({ pos: [x, 0, -3.2], size: 0.07 + Math.random() * 0.04 });
      }
    }
    for (let z = -3; z <= 3; z += roadTreeSpacing) {
      if (Math.random() > 0.5) {
        trees.push({ pos: [4.5, 0, z], size: 0.07 + Math.random() * 0.04 });
        trees.push({ pos: [-4.5, 0, z], size: 0.07 + Math.random() * 0.04 });
      }
    }
    
    return trees;
  }, [plots]);
  
  return (
    <>
      {treeData.map((t, i) => (
        <Tree key={i} position={t.pos} size={t.size} />
      ))}
    </>
  );
}

function InstancedHouses({ plots }: { plots: PlotFeature[] }) {
  const houseData = useMemo(() => {
    const houses: { pos: [number, number, number] }[] = [];
    
    plots.forEach((plot) => {
      if (plot.properties.status === 'sold' && plot.properties.type !== 'park') {
        if (Math.random() > 0.5) {
          const [cx, cy] = plot.properties.centroid;
          houses.push({
            pos: [(cx - OFFSET_X) * SCALE, 0, (cy - OFFSET_Y) * SCALE],
          });
        }
      }
    });
    
    return houses;
  }, [plots]);
  
  return (
    <>
      {houseData.map((h, i) => (
        <House key={i} position={h.pos} />
      ))}
    </>
  );
}

function Scene() {
  const { getFilteredPlots, selectedPlot, hoveredPlot, setSelectedPlot, setHoveredPlot } = useStore();
  const plots = getFilteredPlots();
  
  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[8, 12, 8]}
        intensity={0.55}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-far={40}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.3} groundColor="#e0f2fe" />
      
      <Ground />
      
      {plots.map((plot) => (
        <group key={plot.properties.id}>
          <PlotMesh
            plot={plot}
            isSelected={selectedPlot?.properties.id === plot.properties.id}
            isHovered={hoveredPlot?.properties.id === plot.properties.id}
            onClick={() => setSelectedPlot(plot)}
            onHover={(h) => setHoveredPlot(h ? plot : null)}
          />
          <PlotOutline plot={plot} />
          <StatusPin 
            plot={plot} 
            isSelected={selectedPlot?.properties.id === plot.properties.id}
          />
        </group>
      ))}
      
      <InstancedTrees plots={plots} />
      <InstancedHouses plots={plots} />
      
      <OrbitControls
        makeDefault
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.3}
        minDistance={2}
        maxDistance={12}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
        rotateSpeed={0.5}
        zoomSpeed={0.8}
      />
    </>
  );
}

function LoadingFallback() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <ambientLight intensity={0.5} />
    </group>
  );
}

export function Model3DView() {
  return (
    <div className="h-full w-full relative bg-gradient-to-b from-sky-100 via-sky-50 to-white">
      <Canvas
        shadows
        camera={{ position: [4, 5, 4], fov: 50 }}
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
