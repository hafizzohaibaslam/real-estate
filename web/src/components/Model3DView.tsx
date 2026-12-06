'use client';

import { useMemo, Suspense, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, Line, Environment } from '@react-three/drei';
import { useStore, Plot, STATUS_COLORS, Road, Park, Amenity } from '@/store/plotStore';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, RotateCcw, Focus } from 'lucide-react';

const SCALE = 0.008;
const CENTER_X = 1200;
const CENTER_Y = 1400;

const PASTEL_STATUS: Record<string, string> = {
  available: '#bbf7d0',
  reserved: '#fef08a',
  sold: '#fecaca',
  possession: '#bfdbfe',
};

function Ground() {
  const { society } = useStore();
  if (!society) return null;
  
  const w = society.bounds[2] * SCALE;
  const h = society.bounds[3] * SCALE;
  
  return (
    <group>
      {/* Grass ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[w + 2, h + 2]} />
        <meshStandardMaterial color="#86efac" roughness={0.9} />
      </mesh>
      {/* Boundary wall */}
      <Line
        points={[
          [-w/2, 0.05, -h/2],
          [w/2, 0.05, -h/2],
          [w/2, 0.05, h/2],
          [-w/2, 0.05, h/2],
          [-w/2, 0.05, -h/2],
        ]}
        color="#78716c"
        lineWidth={3}
      />
    </group>
  );
}

function RoadMesh({ road }: { road: Road }) {
  const cx = (road.bounds.x + road.bounds.w / 2 - CENTER_X) * SCALE;
  const cy = (road.bounds.y + road.bounds.h / 2 - CENTER_Y) * SCALE;
  const w = road.bounds.w * SCALE;
  const h = road.bounds.h * SCALE;
  const kerbHeight = 0.015;
  const kerbWidth = 0.03;
  const footpathWidth = 0.06;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Green verge */}
      <mesh position={[0, 0.001, 0]} receiveShadow>
        <boxGeometry args={[w + 0.3, 0.005, h + 0.3]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>
      
      {/* Footpath */}
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <boxGeometry args={[w + footpathWidth * 2, 0.01, h + footpathWidth * 2]} />
        <meshStandardMaterial color="#d6d3d1" roughness={0.9} />
      </mesh>
      
      {/* Kerb */}
      <mesh position={[0, kerbHeight / 2 + 0.01, 0]} receiveShadow>
        <boxGeometry args={[w + kerbWidth, kerbHeight, h + kerbWidth]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
      
      {/* Asphalt road */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[w, 0.015, h]} />
        <meshStandardMaterial color="#57534e" roughness={0.95} />
      </mesh>
      
      {/* Center line */}
      {(w > h ? w : h) > 0.5 && (
        <Line
          points={w > h 
            ? [[-w/2 + 0.1, 0.03, 0], [w/2 - 0.1, 0.03, 0]]
            : [[0, 0.03, -h/2 + 0.1], [0, 0.03, h/2 - 0.1]]
          }
          color="#fafaf9"
          lineWidth={1}
          dashed
          dashSize={0.08}
          gapSize={0.1}
        />
      )}
    </group>
  );
}

function Roundabout({ center, radius }: { center: { x: number; y: number }; radius: number }) {
  const cx = (center.x - CENTER_X) * SCALE;
  const cy = (center.y - CENTER_Y) * SCALE;
  const r = radius * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Road circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[r, r + 0.25, 32]} />
        <meshStandardMaterial color="#57534e" roughness={0.95} />
      </mesh>
      
      {/* Inner landscaping */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[r, 32]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>
      
      {/* Fountain base */}
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.15, 0.18, 0.06, 16]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      
      {/* Fountain water */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.05, 16]} />
        <meshStandardMaterial color="#7dd3fc" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

function PlotMesh({ plot, isSelected, isHovered, onClick, onHover }: {
  plot: Plot;
  isSelected: boolean;
  isHovered: boolean;
  onClick: () => void;
  onHover: (h: boolean) => void;
}) {
  const color = isSelected ? '#dbeafe' : isHovered ? '#fef3c7' : PASTEL_STATUS[plot.status] || '#fef7ed';
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  const w = (plot.bounds[2] - plot.bounds[0]) * SCALE;
  const h = (plot.bounds[3] - plot.bounds[1]) * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Raised plot pad */}
      <mesh
        position={[0, 0.015, 0]}
        receiveShadow
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(true); }}
        onPointerOut={() => onHover(false)}
      >
        <boxGeometry args={[w - 0.01, 0.025, h - 0.01]} />
        <meshStandardMaterial color={color} />
      </mesh>
      
      {/* Border */}
      <Line
        points={[
          [-w/2, 0.03, -h/2],
          [w/2, 0.03, -h/2],
          [w/2, 0.03, h/2],
          [-w/2, 0.03, h/2],
          [-w/2, 0.03, -h/2],
        ]}
        color={isSelected ? '#3b82f6' : '#a8a29e'}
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
    <group position={[cx, 0.12, cy]}>
      <mesh>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.018, 12, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Tree({ position, species = 0, scale = 1 }: { position: [number, number, number]; species?: number; scale?: number }) {
  const hues = [128, 135, 142];
  const hue = hues[species % 3];
  const s = 0.08 * scale;
  
  return (
    <group position={position} rotation={[0, Math.random() * Math.PI * 2, 0]}>
      {/* Trunk */}
      <mesh position={[0, s * 0.5, 0]} castShadow>
        <cylinderGeometry args={[s * 0.08, s * 0.1, s, 6]} />
        <meshStandardMaterial color="#a3a3a3" />
      </mesh>
      
      {/* Canopy - varied by species */}
      {species === 0 && (
        <mesh position={[0, s * 1.2, 0]} castShadow>
          <sphereGeometry args={[s * 0.7, 12, 12]} />
          <meshStandardMaterial color={`hsl(${hue}, 50%, 40%)`} />
        </mesh>
      )}
      {species === 1 && (
        <mesh position={[0, s * 1.3, 0]} castShadow>
          <coneGeometry args={[s * 0.5, s * 1.2, 8]} />
          <meshStandardMaterial color={`hsl(${hue}, 55%, 35%)`} />
        </mesh>
      )}
      {species === 2 && (
        <group position={[0, s * 1, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[s * 0.5, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue}, 45%, 42%)`} />
          </mesh>
          <mesh position={[s * 0.3, s * 0.2, 0]} castShadow>
            <sphereGeometry args={[s * 0.4, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue + 5}, 50%, 45%)`} />
          </mesh>
          <mesh position={[-s * 0.25, s * 0.15, s * 0.2]} castShadow>
            <sphereGeometry args={[s * 0.35, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue - 3}, 48%, 38%)`} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function PakistaniHouse({ position, width, depth, hasBalcony = false }: { 
  position: [number, number, number]; 
  width: number; 
  depth: number;
  hasBalcony?: boolean;
}) {
  const h = 0.12;
  const w = width * 0.75;
  const d = depth * 0.75;
  
  return (
    <group position={position}>
      {/* Boundary wall */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.05, depth]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      
      {/* Main building - 2 storey */}
      <mesh position={[0, h, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h * 2, d]} />
        <meshStandardMaterial color="#fafaf9" />
      </mesh>
      
      {/* Flat roof with parapet */}
      <mesh position={[0, h * 2 + 0.01, 0]} castShadow>
        <boxGeometry args={[w + 0.02, 0.02, d + 0.02]} />
        <meshStandardMaterial color="#e5e5e5" />
      </mesh>
      <mesh position={[0, h * 2 + 0.025, 0]}>
        <boxGeometry args={[w + 0.03, 0.025, d + 0.03]} />
        <meshStandardMaterial color="#d4d4d4" transparent opacity={0.8} />
      </mesh>
      
      {/* Front door */}
      <mesh position={[0, 0.05, d / 2 + 0.001]} castShadow>
        <boxGeometry args={[w * 0.2, 0.1, 0.01]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
      
      {/* Windows */}
      {[-1, 1].map((side, i) => (
        <mesh key={i} position={[side * w * 0.3, h * 0.7, d / 2 + 0.002]}>
          <boxGeometry args={[w * 0.15, 0.06, 0.005]} />
          <meshStandardMaterial color="#bfdbfe" />
        </mesh>
      ))}
      {[-1, 1].map((side, i) => (
        <mesh key={`upper-${i}`} position={[side * w * 0.3, h * 1.5, d / 2 + 0.002]}>
          <boxGeometry args={[w * 0.15, 0.06, 0.005]} />
          <meshStandardMaterial color="#bfdbfe" />
        </mesh>
      ))}
      
      {/* Balcony */}
      {hasBalcony && (
        <group position={[0, h * 1.3, d / 2 + 0.03]}>
          <mesh castShadow>
            <boxGeometry args={[w * 0.4, 0.015, 0.06]} />
            <meshStandardMaterial color="#e5e5e5" />
          </mesh>
          <mesh position={[0, 0.025, 0.025]}>
            <boxGeometry args={[w * 0.4, 0.04, 0.01]} />
            <meshStandardMaterial color="#d4d4d4" />
          </mesh>
        </group>
      )}
      
      {/* Gate */}
      <mesh position={[0, 0.04, depth / 2 - 0.01]}>
        <boxGeometry args={[w * 0.25, 0.08, 0.015]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
    </group>
  );
}

function MosqueBuilding({ amenity }: { amenity: Amenity }) {
  const cx = (amenity.centroid.x - CENTER_X) * SCALE;
  const cy = (amenity.centroid.y - CENTER_Y) * SCALE;
  const w = (amenity.bounds[2] - amenity.bounds[0]) * SCALE;
  const h = (amenity.bounds[3] - amenity.bounds[1]) * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Main building */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.8, 0.2, h * 0.8]} />
        <meshStandardMaterial color="#fafaf9" />
      </mesh>
      
      {/* Dome */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <sphereGeometry args={[w * 0.25, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
      
      {/* Minarets */}
      {[-1, 1].map((side, i) => (
        <group key={i} position={[side * w * 0.35, 0, side * h * 0.35]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.04, 0.4, 8]} />
            <meshStandardMaterial color="#fafaf9" />
          </mesh>
          <mesh position={[0, 0.42, 0]} castShadow>
            <coneGeometry args={[0.04, 0.06, 8]} />
            <meshStandardMaterial color="#22c55e" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MainGate({ amenity }: { amenity: Amenity }) {
  const cx = (amenity.centroid.x - CENTER_X) * SCALE;
  const cy = (amenity.centroid.y - CENTER_Y) * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Pillars */}
      {[-1, 1].map((side, i) => (
        <mesh key={i} position={[side * 0.3, 0.2, 0]} castShadow>
          <boxGeometry args={[0.08, 0.4, 0.08]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
      ))}
      
      {/* Arch */}
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.7, 0.1, 0.1]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      
      {/* Sign */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.5, 0.08, 0.02]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
    </group>
  );
}

function GenericBuilding({ amenity, color = '#e7e5e4' }: { amenity: Amenity; color?: string }) {
  const cx = (amenity.centroid.x - CENTER_X) * SCALE;
  const cy = (amenity.centroid.y - CENTER_Y) * SCALE;
  const w = (amenity.bounds[2] - amenity.bounds[0]) * SCALE;
  const h = (amenity.bounds[3] - amenity.bounds[1]) * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.85, 0.16, h * 0.85]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <boxGeometry args={[w * 0.9, 0.02, h * 0.9]} />
        <meshStandardMaterial color="#d4d4d4" />
      </mesh>
    </group>
  );
}

function ParkLandscaping({ park }: { park: Park }) {
  const cx = (park.centroid.x - CENTER_X) * SCALE;
  const cy = (park.centroid.y - CENTER_Y) * SCALE;
  const w = (park.bounds[2] - park.bounds[0]) * SCALE;
  const h = (park.bounds[3] - park.bounds[1]) * SCALE;
  
  const hasLake = park.features.includes('lake');
  
  const trees = useMemo(() => {
    const t: { pos: [number, number, number]; species: number; scale: number }[] = [];
    const count = Math.floor((w * h) * 150);
    for (let i = 0; i < count; i++) {
      t.push({
        pos: [
          cx + (Math.random() - 0.5) * w * 0.85,
          0,
          cy + (Math.random() - 0.5) * h * 0.85,
        ],
        species: Math.floor(Math.random() * 3),
        scale: 0.8 + Math.random() * 0.5,
      });
    }
    return t;
  }, [cx, cy, w, h]);
  
  return (
    <group>
      {/* Park grass */}
      <mesh position={[cx, 0.005, cy]} receiveShadow>
        <boxGeometry args={[w, 0.01, h]} />
        <meshStandardMaterial color="#4ade80" />
      </mesh>
      
      {/* Border */}
      <Line
        points={[
          [cx - w/2, 0.015, cy - h/2],
          [cx + w/2, 0.015, cy - h/2],
          [cx + w/2, 0.015, cy + h/2],
          [cx - w/2, 0.015, cy + h/2],
          [cx - w/2, 0.015, cy - h/2],
        ]}
        color="#16a34a"
        lineWidth={2}
      />
      
      {/* Lake */}
      {hasLake && (
        <mesh position={[cx, 0.012, cy]} rotation={[-Math.PI / 2, 0, 0]} scale={[w * 0.25, h * 0.2, 1]}>
          <circleGeometry args={[1, 32]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.85} />
        </mesh>
      )}
      
      {/* Trees */}
      {trees.map((t, i) => (
        <Tree key={i} position={t.pos} species={t.species} scale={t.scale} />
      ))}
    </group>
  );
}

function Scene() {
  const { society, getFilteredPlots, selectedPlot, hoveredPlot, setSelectedPlot, setHoveredPlot } = useStore();
  
  if (!society) return null;
  
  const plots = getFilteredPlots();
  const plotIds = new Set(plots.map(p => p.id));
  
  const houses = useMemo(() => {
    return society.plots
      .filter(p => (p.status === 'sold' || p.status === 'possession') && p.type === 'residential')
      .slice(0, 300)
      .map(p => ({
        position: [(p.centroid.x - CENTER_X) * SCALE, 0.025, (p.centroid.y - CENTER_Y) * SCALE] as [number, number, number],
        width: (p.bounds[2] - p.bounds[0]) * SCALE,
        depth: (p.bounds[3] - p.bounds[1]) * SCALE,
        hasBalcony: Math.random() > 0.5,
      }));
  }, [society.plots]);
  
  const roadTrees = useMemo(() => {
    const trees: { pos: [number, number, number]; species: number; scale: number }[] = [];
    
    for (const road of society.roads) {
      const { x, y, w, h } = road.bounds;
      const isHorizontal = w > h;
      const length = isHorizontal ? w : h;
      const spacing = 50 * SCALE;
      const steps = Math.floor(length * SCALE / spacing);
      
      for (let i = 0; i <= steps; i++) {
        const t = i / Math.max(steps, 1);
        const offset = (road.width / 2 + 20) * SCALE;
        
        if (isHorizontal) {
          const px = (x + w * t - CENTER_X) * SCALE;
          const py = (y + h / 2 - CENTER_Y) * SCALE;
          trees.push({ pos: [px, 0, py - offset], species: i % 3, scale: 1 + Math.random() * 0.3 });
          trees.push({ pos: [px, 0, py + offset], species: (i + 1) % 3, scale: 1 + Math.random() * 0.3 });
        } else {
          const px = (x + w / 2 - CENTER_X) * SCALE;
          const py = (y + h * t - CENTER_Y) * SCALE;
          trees.push({ pos: [px - offset, 0, py], species: i % 3, scale: 1 + Math.random() * 0.3 });
          trees.push({ pos: [px + offset, 0, py], species: (i + 1) % 3, scale: 1 + Math.random() * 0.3 });
        }
      }
    }
    return trees.slice(0, 400);
  }, [society.roads]);
  
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[15, 25, 15]}
        intensity={0.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={80}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-bias={-0.0001}
      />
      <hemisphereLight intensity={0.35} groundColor="#86efac" color="#bfdbfe" />
      
      <Ground />
      
      {society.roads.map(road => (
        <RoadMesh key={road.id} road={road} />
      ))}
      
      {society.roundabout && (
        <Roundabout center={society.roundabout.center} radius={society.roundabout.radius} />
      )}
      
      {society.parks.map(park => (
        <ParkLandscaping key={park.id} park={park} />
      ))}
      
      {society.amenities.map(amenity => {
        if (amenity.type === 'mosque') return <MosqueBuilding key={amenity.id} amenity={amenity} />;
        if (amenity.type === 'gate') return <MainGate key={amenity.id} amenity={amenity} />;
        if (amenity.type === 'hospital') return <GenericBuilding key={amenity.id} amenity={amenity} color="#fecaca" />;
        if (amenity.type === 'school') return <GenericBuilding key={amenity.id} amenity={amenity} color="#fef08a" />;
        return <GenericBuilding key={amenity.id} amenity={amenity} />;
      })}
      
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
      
      {society.plots.filter(p => plotIds.has(p.id)).slice(0, 200).map(plot => (
        <StatusPin key={`pin-${plot.id}`} plot={plot} isSelected={selectedPlot?.id === plot.id} />
      ))}
      
      {houses.map((h, i) => (
        <PakistaniHouse key={i} position={h.position} width={h.width} depth={h.depth} hasBalcony={h.hasBalcony} />
      ))}
      
      {roadTrees.map((t, i) => (
        <Tree key={`tree-${i}`} position={t.pos} species={t.species} scale={t.scale} />
      ))}
      
      <OrbitControls
        makeDefault
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.2}
        minDistance={2}
        maxDistance={35}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
      />
      
      <Sky sunPosition={[80, 60, 80]} rayleigh={0.5} />
      <fog attach="fog" args={['#e0f2fe', 15, 45]} />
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
    <div className="h-full w-full relative bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50">
      <Canvas
        shadows
        camera={{ position: [12, 15, 12], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <Scene />
        </Suspense>
      </Canvas>
      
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
