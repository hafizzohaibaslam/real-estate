'use client';

import { useRef, useEffect, useState, Suspense, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky, Line, Text, PointerLockControls } from '@react-three/drei';
import { useStore, Plot, STATUS_COLORS, formatArea } from '@/store/plotStore';
import * as THREE from 'three';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, MousePointer, Footprints } from 'lucide-react';

const SCALE = 0.01;
const CENTER_X = 1400;
const CENTER_Y = 1600;
const WALK_SPEED = 0.08;
const TURN_SPEED = 0.03;

const PASTEL_STATUS: Record<string, string> = {
  available: '#bbf7d0',
  reserved: '#fef08a',
  sold: '#fecaca',
  possession: '#bfdbfe',
};

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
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
              <meshStandardMaterial color="#6b7280" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.012, width * SCALE * 0.4]} receiveShadow>
              <boxGeometry args={[length, 0.015, 0.03]} />
              <meshStandardMaterial color="#d4d4d4" />
            </mesh>
            <mesh position={[0, 0.012, -width * SCALE * 0.4]} receiveShadow>
              <boxGeometry args={[length, 0.015, 0.03]} />
              <meshStandardMaterial color="#d4d4d4" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

function PlotMesh({ plot }: { plot: Plot }) {
  const color = PASTEL_STATUS[plot.status] || '#fef3c7';
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  const w = (plot.bounds[2] - plot.bounds[0]) * SCALE;
  const h = (plot.bounds[3] - plot.bounds[1]) * SCALE;
  
  return (
    <group position={[cx, 0.01, cy]}>
      <mesh receiveShadow>
        <boxGeometry args={[w, 0.02, h]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Line
        points={[
          [-w/2, 0.015, -h/2], [w/2, 0.015, -h/2], [w/2, 0.015, h/2], [-w/2, 0.015, h/2], [-w/2, 0.015, -h/2]
        ]}
        color="#a3a3a3"
        lineWidth={1}
      />
    </group>
  );
}

function FloatingLabel({ plot, cameraPosition }: { plot: Plot; cameraPosition: THREE.Vector3 }) {
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  
  const distance = cameraPosition.distanceTo(new THREE.Vector3(cx, 0.3, cy));
  const isNearby = distance < 3;
  
  if (!isNearby) return null;
  
  return (
    <group position={[cx, 0.4, cy]}>
      <mesh>
        <planeGeometry args={[0.3, 0.12]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} />
      </mesh>
      <Text
        position={[0, 0.015, 0.001]}
        fontSize={0.04}
        color="#374151"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {`Plot ${plot.number}`}
      </Text>
      <Text
        position={[0, -0.025, 0.001]}
        fontSize={0.025}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        {formatArea(plot.marla)}
      </Text>
      <mesh position={[0.12, 0.015, 0.001]}>
        <circleGeometry args={[0.015, 12]} />
        <meshBasicMaterial color={STATUS_COLORS[plot.status]} />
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
  const h = 0.12 + Math.random() * 0.05;
  const hasRoof = Math.random() > 0.4;
  
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width * 0.7, h, depth * 0.7]} />
        <meshStandardMaterial color="#fafafa" />
      </mesh>
      {hasRoof && (
        <mesh position={[0, h + 0.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[Math.max(width, depth) * 0.5, 0.06, 4]} />
          <meshStandardMaterial color="#e5e5e5" />
        </mesh>
      )}
      <mesh position={[0, h * 0.4, depth * 0.35]} castShadow>
        <boxGeometry args={[width * 0.15, h * 0.5, 0.01]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
    </group>
  );
}

function WalkController({ keys }: { keys: { forward: boolean; backward: boolean; left: boolean; right: boolean } }) {
  const { camera } = useThree();
  const velocity = useRef(new THREE.Vector3());
  const direction = useRef(new THREE.Vector3());
  
  useFrame(() => {
    direction.current.set(0, 0, 0);
    
    if (keys.forward) direction.current.z -= 1;
    if (keys.backward) direction.current.z += 1;
    if (keys.left) direction.current.x -= 1;
    if (keys.right) direction.current.x += 1;
    
    direction.current.normalize();
    
    if (direction.current.length() > 0) {
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
      
      const move = new THREE.Vector3()
        .addScaledVector(forward, -direction.current.z * WALK_SPEED)
        .addScaledVector(right, direction.current.x * WALK_SPEED);
      
      camera.position.add(move);
      camera.position.y = 0.25;
      
      camera.position.x = Math.max(-25, Math.min(25, camera.position.x));
      camera.position.z = Math.max(-25, Math.min(25, camera.position.z));
    }
  });
  
  return null;
}

function Scene({ keys }: { keys: { forward: boolean; backward: boolean; left: boolean; right: boolean } }) {
  const { society, setSelectedPlot } = useStore();
  const { camera } = useThree();
  const [cameraPos, setCameraPos] = useState(new THREE.Vector3());
  
  useFrame(() => {
    setCameraPos(camera.position.clone());
  });
  
  const houses = useMemo(() => {
    if (!society) return [];
    return society.plots
      .filter(p => (p.status === 'sold' || p.status === 'possession') && p.type === 'residential')
      .map(p => ({
        position: [(p.centroid.x - CENTER_X) * SCALE, 0, (p.centroid.y - CENTER_Y) * SCALE] as [number, number, number],
        width: (p.bounds[2] - p.bounds[0]) * SCALE,
        depth: (p.bounds[3] - p.bounds[1]) * SCALE,
      }));
  }, [society]);
  
  const roadTrees = useMemo(() => {
    if (!society) return [];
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
  }, [society]);
  
  if (!society) return null;
  
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[20, 30, 20]}
        intensity={0.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={100}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />
      <hemisphereLight intensity={0.3} groundColor="#dcfce7" />
      
      <Ground />
      
      {society.roads.map(road => (
        <Road key={road.id} segments={road.segments} width={road.width} />
      ))}
      
      {society.plots.map(plot => (
        <PlotMesh key={plot.id} plot={plot} />
      ))}
      
      {society.plots.map(plot => (
        <FloatingLabel key={`label-${plot.id}`} plot={plot} cameraPosition={cameraPos} />
      ))}
      
      {houses.slice(0, 300).map((h, i) => (
        <House key={i} position={h.position} width={h.width} depth={h.depth} />
      ))}
      
      {roadTrees.slice(0, 500).map((pos, i) => (
        <Tree key={i} position={pos} size={0.15 + Math.random() * 0.08} />
      ))}
      
      <WalkController keys={keys} />
      <PointerLockControls />
      
      <Sky sunPosition={[100, 50, 100]} />
      <fog attach="fog" args={['#e0f2fe', 5, 40]} />
    </>
  );
}

function LoadingFallback() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.5, 1, 0.5]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <ambientLight intensity={0.5} />
    </group>
  );
}

export function WalkView() {
  const [keys, setKeys] = useState({ forward: false, backward: false, left: false, right: false });
  const [isLocked, setIsLocked] = useState(false);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          setKeys(k => ({ ...k, forward: true }));
          break;
        case 'KeyS':
        case 'ArrowDown':
          setKeys(k => ({ ...k, backward: true }));
          break;
        case 'KeyA':
        case 'ArrowLeft':
          setKeys(k => ({ ...k, left: true }));
          break;
        case 'KeyD':
        case 'ArrowRight':
          setKeys(k => ({ ...k, right: true }));
          break;
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          setKeys(k => ({ ...k, forward: false }));
          break;
        case 'KeyS':
        case 'ArrowDown':
          setKeys(k => ({ ...k, backward: false }));
          break;
        case 'KeyA':
        case 'ArrowLeft':
          setKeys(k => ({ ...k, left: false }));
          break;
        case 'KeyD':
        case 'ArrowRight':
          setKeys(k => ({ ...k, right: false }));
          break;
      }
    };
    
    const handlePointerLockChange = () => {
      setIsLocked(document.pointerLockElement !== null);
    };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    document.addEventListener('pointerlockchange', handlePointerLockChange);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
    };
  }, []);
  
  return (
    <div className="h-full w-full relative bg-gradient-to-b from-sky-200 via-sky-100 to-white">
      <Canvas
        shadows
        camera={{ position: [0, 0.25, 2], fov: 75 }}
        gl={{ antialias: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <Scene keys={keys} />
        </Suspense>
      </Canvas>
      
      {!isLocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 text-center shadow-2xl max-w-sm">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Footprints className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Walk Mode</h3>
            <p className="text-gray-600 mb-6">
              Click anywhere to start walking through the society. Use WASD or arrow keys to move, mouse to look around.
            </p>
            <div className="text-sm text-gray-500">
              Press ESC to exit walk mode
            </div>
          </div>
        </div>
      )}
      
      {isLocked && (
        <>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2">
            <Footprints className="w-5 h-5 text-emerald-600" />
            <span className="font-medium text-gray-900">Walk Mode</span>
            <span className="text-sm text-gray-500 ml-2">ESC to exit</span>
          </div>
          
          <div className="absolute bottom-6 right-6 md:hidden">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                onTouchStart={() => setKeys(k => ({ ...k, forward: true }))}
                onTouchEnd={() => setKeys(k => ({ ...k, forward: false }))}
                className="w-14 h-14 bg-white/90 rounded-xl flex items-center justify-center shadow-lg active:bg-gray-100"
              >
                <ArrowUp className="w-6 h-6 text-gray-700" />
              </button>
              <div />
              <button
                onTouchStart={() => setKeys(k => ({ ...k, left: true }))}
                onTouchEnd={() => setKeys(k => ({ ...k, left: false }))}
                className="w-14 h-14 bg-white/90 rounded-xl flex items-center justify-center shadow-lg active:bg-gray-100"
              >
                <ArrowLeft className="w-6 h-6 text-gray-700" />
              </button>
              <button
                onTouchStart={() => setKeys(k => ({ ...k, backward: true }))}
                onTouchEnd={() => setKeys(k => ({ ...k, backward: false }))}
                className="w-14 h-14 bg-white/90 rounded-xl flex items-center justify-center shadow-lg active:bg-gray-100"
              >
                <ArrowDown className="w-6 h-6 text-gray-700" />
              </button>
              <button
                onTouchStart={() => setKeys(k => ({ ...k, right: true }))}
                onTouchEnd={() => setKeys(k => ({ ...k, right: false }))}
                className="w-14 h-14 bg-white/90 rounded-xl flex items-center justify-center shadow-lg active:bg-gray-100"
              >
                <ArrowRight className="w-6 h-6 text-gray-700" />
              </button>
            </div>
          </div>
          
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <div className="w-1 h-1 bg-white rounded-full ring-2 ring-gray-400" />
          </div>
        </>
      )}
    </div>
  );
}
