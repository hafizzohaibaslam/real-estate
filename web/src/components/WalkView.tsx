'use client';

import { useRef, useEffect, useState, Suspense, useMemo, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky, Line, Text, PointerLockControls } from '@react-three/drei';
import { useStore, Plot, STATUS_COLORS, formatArea, Road } from '@/store/plotStore';
import * as THREE from 'three';
import { Footprints, ArrowUp } from 'lucide-react';

const SCALE = 0.008;
const CENTER_X = 1200;
const CENTER_Y = 1400;
const CAMERA_HEIGHT = 1.7 * 0.01; // 1.7m at scale
const WALK_SPEED = 0.06;
const COLLISION_RADIUS = 0.08;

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
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[w + 2, h + 2]} />
      <meshStandardMaterial color="#86efac" roughness={0.9} />
    </mesh>
  );
}

function RoadMesh({ road }: { road: Road }) {
  const cx = (road.bounds.x + road.bounds.w / 2 - CENTER_X) * SCALE;
  const cy = (road.bounds.y + road.bounds.h / 2 - CENTER_Y) * SCALE;
  const w = road.bounds.w * SCALE;
  const h = road.bounds.h * SCALE;
  
  return (
    <group position={[cx, 0, cy]}>
      {/* Verge */}
      <mesh position={[0, 0.001, 0]} receiveShadow>
        <boxGeometry args={[w + 0.2, 0.004, h + 0.2]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>
      
      {/* Footpath */}
      <mesh position={[0, 0.006, 0]} receiveShadow>
        <boxGeometry args={[w + 0.08, 0.008, h + 0.08]} />
        <meshStandardMaterial color="#d6d3d1" />
      </mesh>
      
      {/* Kerb */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[w + 0.02, 0.012, h + 0.02]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
      
      {/* Asphalt */}
      <mesh position={[0, 0.016, 0]} receiveShadow>
        <boxGeometry args={[w, 0.008, h]} />
        <meshStandardMaterial color="#57534e" roughness={0.95} />
      </mesh>
    </group>
  );
}

function PlotMesh({ plot }: { plot: Plot }) {
  const color = PASTEL_STATUS[plot.status] || '#fef7ed';
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  const w = (plot.bounds[2] - plot.bounds[0]) * SCALE;
  const h = (plot.bounds[3] - plot.bounds[1]) * SCALE;
  
  return (
    <mesh position={[cx, 0.01, cy]} receiveShadow>
      <boxGeometry args={[w - 0.01, 0.015, h - 0.01]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function PakistaniHouse({ position, width, depth }: { position: [number, number, number]; width: number; depth: number }) {
  const h = 0.14;
  const w = width * 0.75;
  const d = depth * 0.75;
  
  return (
    <group position={position}>
      {/* Boundary wall */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.05, depth]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      
      {/* Main building */}
      <mesh position={[0, h, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h * 2, d]} />
        <meshStandardMaterial color="#fafaf9" />
      </mesh>
      
      {/* Roof */}
      <mesh position={[0, h * 2 + 0.01, 0]} castShadow>
        <boxGeometry args={[w + 0.02, 0.02, d + 0.02]} />
        <meshStandardMaterial color="#d4d4d4" />
      </mesh>
      
      {/* Windows */}
      {[-1, 1].map((side, i) => (
        <mesh key={i} position={[side * w * 0.3, h * 0.7, d / 2 + 0.002]}>
          <boxGeometry args={[w * 0.15, 0.08, 0.005]} />
          <meshStandardMaterial color="#bfdbfe" />
        </mesh>
      ))}
      {[-1, 1].map((side, i) => (
        <mesh key={`upper-${i}`} position={[side * w * 0.3, h * 1.5, d / 2 + 0.002]}>
          <boxGeometry args={[w * 0.15, 0.08, 0.005]} />
          <meshStandardMaterial color="#bfdbfe" />
        </mesh>
      ))}
      
      {/* Door */}
      <mesh position={[0, 0.06, d / 2 + 0.001]} castShadow>
        <boxGeometry args={[w * 0.2, 0.12, 0.01]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
    </group>
  );
}

function FloatingLabel({ plot, cameraPosition }: { plot: Plot; cameraPosition: THREE.Vector3 }) {
  const cx = (plot.centroid.x - CENTER_X) * SCALE;
  const cy = (plot.centroid.y - CENTER_Y) * SCALE;
  
  const distance = cameraPosition.distanceTo(new THREE.Vector3(cx, 0.3, cy));
  const isNearby = distance < 2;
  
  if (!isNearby) return null;
  
  return (
    <group position={[cx, 0.35, cy]}>
      <mesh>
        <planeGeometry args={[0.25, 0.1]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} />
      </mesh>
      <Text
        position={[0, 0.012, 0.001]}
        fontSize={0.035}
        color="#374151"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {`Plot ${plot.number}`}
      </Text>
      <Text
        position={[0, -0.022, 0.001]}
        fontSize={0.022}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        {formatArea(plot.marla)}
      </Text>
      <mesh position={[0.1, 0.012, 0.001]}>
        <circleGeometry args={[0.012, 12]} />
        <meshBasicMaterial color={STATUS_COLORS[plot.status]} />
      </mesh>
    </group>
  );
}

function Tree({ position, species = 0, scale = 1 }: { position: [number, number, number]; species?: number; scale?: number }) {
  const hues = [128, 135, 142];
  const hue = hues[species % 3];
  const s = 0.1 * scale;
  
  return (
    <group position={position} rotation={[0, Math.random() * Math.PI * 2, 0]}>
      <mesh position={[0, s * 0.5, 0]} castShadow>
        <cylinderGeometry args={[s * 0.06, s * 0.08, s, 6]} />
        <meshStandardMaterial color="#8b7355" />
      </mesh>
      
      {species === 0 && (
        <mesh position={[0, s * 1.3, 0]} castShadow>
          <sphereGeometry args={[s * 0.7, 10, 10]} />
          <meshStandardMaterial color={`hsl(${hue}, 50%, 38%)`} />
        </mesh>
      )}
      {species === 1 && (
        <mesh position={[0, s * 1.4, 0]} castShadow>
          <coneGeometry args={[s * 0.5, s * 1.2, 8]} />
          <meshStandardMaterial color={`hsl(${hue}, 55%, 32%)`} />
        </mesh>
      )}
      {species === 2 && (
        <group position={[0, s * 1.1, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[s * 0.55, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue}, 48%, 40%)`} />
          </mesh>
          <mesh position={[s * 0.35, s * 0.15, 0.1]} castShadow>
            <sphereGeometry args={[s * 0.4, 10, 10]} />
            <meshStandardMaterial color={`hsl(${hue + 5}, 52%, 42%)`} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function WalkController({ keys, joystick, houseColliders }: { 
  keys: { forward: boolean; backward: boolean; left: boolean; right: boolean };
  joystick: { x: number; y: number };
  houseColliders: { x: number; z: number; w: number; h: number }[];
}) {
  const { camera } = useThree();
  const velocity = useRef(new THREE.Vector3());
  
  const checkCollision = useCallback((newX: number, newZ: number): boolean => {
    for (const col of houseColliders) {
      const halfW = col.w / 2 + COLLISION_RADIUS;
      const halfH = col.h / 2 + COLLISION_RADIUS;
      if (newX > col.x - halfW && newX < col.x + halfW &&
          newZ > col.z - halfH && newZ < col.z + halfH) {
        return true;
      }
    }
    return false;
  }, [houseColliders]);
  
  useFrame(() => {
    const direction = new THREE.Vector3();
    
    // Keyboard input
    if (keys.forward) direction.z -= 1;
    if (keys.backward) direction.z += 1;
    if (keys.left) direction.x -= 1;
    if (keys.right) direction.x += 1;
    
    // Joystick input
    direction.x += joystick.x;
    direction.z -= joystick.y;
    
    if (direction.length() > 0.01) {
      direction.normalize();
      
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
      
      const move = new THREE.Vector3()
        .addScaledVector(forward, -direction.z * WALK_SPEED)
        .addScaledVector(right, direction.x * WALK_SPEED);
      
      const newX = camera.position.x + move.x;
      const newZ = camera.position.z + move.z;
      
      // Check collision
      if (!checkCollision(newX, newZ)) {
        camera.position.x = newX;
        camera.position.z = newZ;
      } else if (!checkCollision(newX, camera.position.z)) {
        camera.position.x = newX;
      } else if (!checkCollision(camera.position.x, newZ)) {
        camera.position.z = newZ;
      }
      
      // Lock Y to camera height
      camera.position.y = CAMERA_HEIGHT;
      
      // Clamp to society bounds
      const { society } = useStore.getState();
      if (society) {
        const maxX = (society.bounds[2] - CENTER_X) * SCALE - 0.5;
        const maxZ = (society.bounds[3] - CENTER_Y) * SCALE - 0.5;
        const minX = -CENTER_X * SCALE + 0.5;
        const minZ = -CENTER_Y * SCALE + 0.5;
        camera.position.x = Math.max(minX, Math.min(maxX, camera.position.x));
        camera.position.z = Math.max(minZ, Math.min(maxZ, camera.position.z));
      }
    }
  });
  
  return null;
}

function Scene({ keys, joystick }: { 
  keys: { forward: boolean; backward: boolean; left: boolean; right: boolean };
  joystick: { x: number; y: number };
}) {
  const { society, setSelectedPlot } = useStore();
  const { camera } = useThree();
  const [cameraPos, setCameraPos] = useState(new THREE.Vector3());
  
  useFrame(() => {
    setCameraPos(camera.position.clone());
  });
  
  const { houses, houseColliders } = useMemo(() => {
    if (!society) return { houses: [], houseColliders: [] };
    
    const h = society.plots
      .filter(p => (p.status === 'sold' || p.status === 'possession') && p.type === 'residential')
      .slice(0, 350)
      .map(p => ({
        position: [(p.centroid.x - CENTER_X) * SCALE, 0.02, (p.centroid.y - CENTER_Y) * SCALE] as [number, number, number],
        width: (p.bounds[2] - p.bounds[0]) * SCALE,
        depth: (p.bounds[3] - p.bounds[1]) * SCALE,
      }));
    
    const c = h.map(house => ({
      x: house.position[0],
      z: house.position[2],
      w: house.width,
      h: house.depth,
    }));
    
    return { houses: h, houseColliders: c };
  }, [society]);
  
  const roadTrees = useMemo(() => {
    if (!society) return [];
    const trees: { pos: [number, number, number]; species: number; scale: number }[] = [];
    
    for (const road of society.roads) {
      const { x, y, w, h } = road.bounds;
      const isHorizontal = w > h;
      const length = isHorizontal ? w : h;
      const spacing = 40 * SCALE;
      const steps = Math.floor(length * SCALE / spacing);
      
      for (let i = 0; i <= steps; i++) {
        const t = i / Math.max(steps, 1);
        const offset = (road.width / 2 + 15) * SCALE;
        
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
    return trees.slice(0, 500);
  }, [society]);
  
  if (!society) return null;
  
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[15, 25, 15]}
        intensity={0.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={60}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <hemisphereLight intensity={0.3} groundColor="#86efac" color="#bfdbfe" />
      
      <Ground />
      
      {society.roads.map(road => (
        <RoadMesh key={road.id} road={road} />
      ))}
      
      {society.plots.map(plot => (
        <PlotMesh key={plot.id} plot={plot} />
      ))}
      
      {society.plots.map(plot => (
        <FloatingLabel key={`label-${plot.id}`} plot={plot} cameraPosition={cameraPos} />
      ))}
      
      {houses.map((h, i) => (
        <PakistaniHouse key={i} position={h.position} width={h.width} depth={h.depth} />
      ))}
      
      {roadTrees.map((t, i) => (
        <Tree key={i} position={t.pos} species={t.species} scale={t.scale} />
      ))}
      
      <WalkController keys={keys} joystick={joystick} houseColliders={houseColliders} />
      <PointerLockControls />
      
      <Sky sunPosition={[80, 50, 80]} rayleigh={0.4} />
      <fog attach="fog" args={['#e0f2fe', 4, 25]} />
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

function MobileJoystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  
  const handleMove = useCallback((clientX: number, clientY: number) => {
    if (!outerRef.current) return;
    const rect = outerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxRadius = rect.width / 2 - 25;
    
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);
    
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    
    setPosition({ x: dx, y: dy });
    onChange(dx / maxRadius, -dy / maxRadius);
  }, [onChange]);
  
  const handleEnd = useCallback(() => {
    setActive(false);
    setPosition({ x: 0, y: 0 });
    onChange(0, 0);
  }, [onChange]);
  
  useEffect(() => {
    const handleTouchMove = (e: TouchEvent) => {
      if (active && e.touches[0]) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    
    const handleTouchEnd = () => handleEnd();
    
    if (active) {
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleTouchEnd);
    }
    
    return () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [active, handleMove, handleEnd]);
  
  return (
    <div
      ref={outerRef}
      className="w-32 h-32 bg-white/30 backdrop-blur-sm rounded-full border-2 border-white/50 relative"
      onTouchStart={(e) => {
        setActive(true);
        if (e.touches[0]) {
          handleMove(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
    >
      <div
        className="w-14 h-14 bg-white/80 rounded-full absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 shadow-lg flex items-center justify-center"
        style={{
          transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
        }}
      >
        <ArrowUp className="w-6 h-6 text-gray-600" />
      </div>
    </div>
  );
}

export function WalkView() {
  const [keys, setKeys] = useState({ forward: false, backward: false, left: false, right: false });
  const [joystick, setJoystick] = useState({ x: 0, y: 0 });
  const [isLocked, setIsLocked] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    setIsMobile('ontouchstart' in window);
    
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': setKeys(k => ({ ...k, forward: true })); break;
        case 'KeyS': case 'ArrowDown': setKeys(k => ({ ...k, backward: true })); break;
        case 'KeyA': case 'ArrowLeft': setKeys(k => ({ ...k, left: true })); break;
        case 'KeyD': case 'ArrowRight': setKeys(k => ({ ...k, right: true })); break;
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': setKeys(k => ({ ...k, forward: false })); break;
        case 'KeyS': case 'ArrowDown': setKeys(k => ({ ...k, backward: false })); break;
        case 'KeyA': case 'ArrowLeft': setKeys(k => ({ ...k, left: false })); break;
        case 'KeyD': case 'ArrowRight': setKeys(k => ({ ...k, right: false })); break;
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
    <div className="h-full w-full relative bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50">
      <Canvas
        shadows
        camera={{ position: [0, CAMERA_HEIGHT, 1], fov: 75 }}
        gl={{ antialias: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={<LoadingFallback />}>
          <Scene keys={keys} joystick={joystick} />
        </Suspense>
      </Canvas>
      
      {!isLocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 text-center shadow-2xl max-w-sm mx-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Footprints className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Walk Mode</h3>
            <p className="text-gray-600 mb-6">
              {isMobile 
                ? 'Use the joystick to move. Swipe to look around.'
                : 'Click to start. Use WASD or arrow keys to move, mouse to look around.'
              }
            </p>
            <div className="text-sm text-gray-500">
              Press ESC to exit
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
          
          {/* Crosshair */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <div className="w-1.5 h-1.5 bg-white rounded-full ring-2 ring-gray-500" />
          </div>
          
          {/* Mobile joystick */}
          {isMobile && (
            <div className="absolute bottom-8 left-8">
              <MobileJoystick onChange={(x, y) => setJoystick({ x, y })} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
