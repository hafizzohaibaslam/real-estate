/**
 * Sapphire Gardens Society Generator
 * 
 * Generates a fictional Pakistani housing society with realistic planning:
 * - 100ft main boulevard, 80/60ft avenues, 40/30ft streets
 * - 4 blocks (A, B, C, D) with residential plots
 * - Standard plot sizes: 5, 7, 10 marla, 1 kanal, 2 kanal
 * - Commercial strip, parks, amenities
 * 
 * Uses deterministic seed for reproducible output.
 */

import * as fs from 'fs';
import * as path from 'path';

// Deterministic random with seed
class SeededRandom {
  private seed: number;
  
  constructor(seed: number) {
    this.seed = seed;
  }
  
  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  
  shuffle<T>(arr: T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

const SEED = 42;
const rng = new SeededRandom(SEED);

// Coordinate system: feet, origin at main gate
// Y increases northward, X increases eastward

// Plot sizes in feet (width x depth)
const PLOT_SIZES: Record<string, { width: number; depth: number; marla: number; sqft: number }> = {
  '5_marla': { width: 25, depth: 45, marla: 5, sqft: 1125 },
  '7_marla': { width: 30, depth: 52.5, marla: 7, sqft: 1575 },
  '10_marla': { width: 35, depth: 65, marla: 10, sqft: 2275 },
  '1_kanal': { width: 50, depth: 90, marla: 20, sqft: 4500 },
  '2_kanal': { width: 75, depth: 120, marla: 40, sqft: 9000 },
  '4_marla_commercial': { width: 20, depth: 45, marla: 4, sqft: 900 },
  '8_marla_commercial': { width: 30, depth: 60, marla: 8, sqft: 1800 },
};

// Road widths in feet
const ROADS = {
  boulevard: 100,
  avenue: 60,
  street: 40,
  lane: 30,
};

// Society dimensions
const SOCIETY = {
  width: 2800,  // feet east-west
  height: 3200, // feet north-south
  gateY: 0,
  centerX: 1400,
  centerY: 1600,
};

// Status distribution
const STATUS_WEIGHTS = {
  available: 35,
  reserved: 15,
  sold: 40,
  possession: 10,
};

// Price ranges per marla (PKR, Lahore 2024 rates - demo)
const PRICE_PER_MARLA: Record<string, { base: number; premium: number }> = {
  residential: { base: 4500000, premium: 6000000 },
  commercial: { base: 12000000, premium: 18000000 },
};

interface Point {
  x: number;
  y: number;
}

interface Plot {
  id: string;
  block: string;
  number: number;
  street: string;
  type: 'residential' | 'commercial';
  sizeKey: string;
  marla: number;
  sqft: number;
  dimensions: { width: number; depth: number };
  bounds: [number, number, number, number]; // [minX, minY, maxX, maxY]
  polygon: Point[];
  centroid: Point;
  features: string[];
  facing: 'N' | 'E' | 'S' | 'W';
  status: 'available' | 'reserved' | 'sold' | 'possession';
  price: number;
  pricePerMarla: number;
  paymentPlan: {
    downPaymentPercent: number;
    months: number;
    frequency: 'monthly' | 'quarterly';
  };
  demo: true;
}

interface Road {
  id: string;
  name: string;
  width: number;
  segments: Array<{ start: Point; end: Point }>;
  type: 'boulevard' | 'avenue' | 'street' | 'lane';
}

interface Amenity {
  id: string;
  name: string;
  type: string;
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  icon: string;
}

interface Park {
  id: string;
  name: string;
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  features: string[];
}

interface Society {
  name: string;
  tagline: string;
  location: {
    city: string;
    coordinates: { lat: number; lng: number };
    description: string;
  };
  bounds: [number, number, number, number];
  stats: {
    totalPlots: number;
    totalArea: string;
    blocks: number;
    parks: number;
  };
  approvalBadge: string;
  demo: true;
  plots: Plot[];
  roads: Road[];
  parks: Park[];
  amenities: Amenity[];
}

function pickStatus(): 'available' | 'reserved' | 'sold' | 'possession' {
  const total = Object.values(STATUS_WEIGHTS).reduce((a, b) => a + b, 0);
  let r = rng.range(0, total);
  for (const [status, weight] of Object.entries(STATUS_WEIGHTS)) {
    r -= weight;
    if (r <= 0) return status as any;
  }
  return 'available';
}

function calculatePrice(
  marla: number,
  type: 'residential' | 'commercial',
  features: string[]
): { price: number; perMarla: number } {
  const range = PRICE_PER_MARLA[type];
  let basePerMarla = rng.range(range.base, range.premium);
  
  // Premiums
  if (features.includes('corner')) basePerMarla *= 1.15;
  if (features.includes('park-facing')) basePerMarla *= 1.12;
  if (features.includes('boulevard-facing')) basePerMarla *= 1.10;
  if (features.includes('main-road')) basePerMarla *= 1.08;
  
  const perMarla = Math.round(basePerMarla / 100000) * 100000;
  return {
    price: perMarla * marla,
    perMarla,
  };
}

function pickPaymentPlan(): Plot['paymentPlan'] {
  const plans = [
    { downPaymentPercent: 20, months: 24, frequency: 'monthly' as const },
    { downPaymentPercent: 25, months: 36, frequency: 'monthly' as const },
    { downPaymentPercent: 30, months: 48, frequency: 'quarterly' as const },
    { downPaymentPercent: 15, months: 18, frequency: 'monthly' as const },
  ];
  return rng.pick(plans);
}

function generatePlots(): {
  plots: Plot[];
  roads: Road[];
  parks: Park[];
  amenities: Amenity[];
} {
  const plots: Plot[] = [];
  const roads: Road[] = [];
  const parks: Park[] = [];
  const amenities: Amenity[] = [];
  
  let plotId = 1;
  
  // Main boulevard (vertical through center)
  const boulevardX = SOCIETY.centerX;
  roads.push({
    id: 'road-boulevard',
    name: 'Main Boulevard',
    width: ROADS.boulevard,
    type: 'boulevard',
    segments: [
      { start: { x: boulevardX, y: 0 }, end: { x: boulevardX, y: SOCIETY.height } }
    ],
  });
  
  // Cross avenue (horizontal through center)
  const avenueY = SOCIETY.centerY;
  roads.push({
    id: 'road-avenue',
    name: 'Central Avenue',
    width: ROADS.avenue,
    type: 'avenue',
    segments: [
      { start: { x: 0, y: avenueY }, end: { x: SOCIETY.width, y: avenueY } }
    ],
  });
  
  // Define blocks
  const blocks = [
    { name: 'A', minX: 100, maxX: boulevardX - ROADS.boulevard / 2 - 50, minY: avenueY + ROADS.avenue / 2 + 50, maxY: SOCIETY.height - 200 },
    { name: 'B', minX: boulevardX + ROADS.boulevard / 2 + 50, maxX: SOCIETY.width - 100, minY: avenueY + ROADS.avenue / 2 + 50, maxY: SOCIETY.height - 200 },
    { name: 'C', minX: 100, maxX: boulevardX - ROADS.boulevard / 2 - 50, minY: 200, maxY: avenueY - ROADS.avenue / 2 - 50 },
    { name: 'D', minX: boulevardX + ROADS.boulevard / 2 + 50, maxX: SOCIETY.width - 100, minY: 200, maxY: avenueY - ROADS.avenue / 2 - 50 },
  ];
  
  // Commercial strip along boulevard (first 300ft from gate)
  const commercialY = 50;
  const commercialHeight = 250;
  for (let side = 0; side < 2; side++) {
    const baseX = side === 0 
      ? boulevardX - ROADS.boulevard / 2 - 60 
      : boulevardX + ROADS.boulevard / 2 + 10;
    const facing = side === 0 ? 'E' : 'W';
    
    let currentX = baseX;
    for (let i = 0; i < 8; i++) {
      const sizeKey = rng.next() > 0.5 ? '8_marla_commercial' : '4_marla_commercial';
      const size = PLOT_SIZES[sizeKey];
      const features: string[] = ['boulevard-facing'];
      if (i === 0 || i === 7) features.push('corner');
      
      const minX = side === 0 ? currentX - size.width : currentX;
      const maxX = side === 0 ? currentX : currentX + size.width;
      const minY = commercialY;
      const maxY = commercialY + size.depth;
      
      const { price, perMarla } = calculatePrice(size.marla, 'commercial', features);
      
      plots.push({
        id: `plot-${plotId}`,
        block: 'Commercial',
        number: plotId,
        street: 'Main Boulevard',
        type: 'commercial',
        sizeKey,
        marla: size.marla,
        sqft: size.sqft,
        dimensions: { width: size.width, depth: size.depth },
        bounds: [minX, minY, maxX, maxY],
        polygon: [
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ],
        centroid: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
        features,
        facing: facing as any,
        status: pickStatus(),
        price,
        pricePerMarla: perMarla,
        paymentPlan: pickPaymentPlan(),
        demo: true,
      });
      plotId++;
      
      currentX = side === 0 ? currentX - size.width - 1 : currentX + size.width + 1;
    }
  }
  
  // Generate residential plots in each block
  for (const block of blocks) {
    const blockWidth = block.maxX - block.minX;
    const blockHeight = block.maxY - block.minY;
    
    // Decide plot mix for this block
    const plotSizeKeys = rng.next() > 0.3
      ? ['5_marla', '7_marla', '10_marla']
      : ['10_marla', '1_kanal', '2_kanal'];
    
    // Create streets within block
    const streetSpacing = 280; // depth of plots on both sides + street (larger spacing = fewer plots)
    const numStreets = Math.min(4, Math.floor(blockHeight / streetSpacing));
    
    for (let streetIdx = 0; streetIdx < numStreets; streetIdx++) {
      const streetY = block.minY + streetIdx * streetSpacing + streetSpacing / 2;
      const streetName = `${block.name}-Street ${streetIdx + 1}`;
      
      roads.push({
        id: `road-${block.name}-${streetIdx}`,
        name: streetName,
        width: ROADS.street,
        type: 'street',
        segments: [
          { start: { x: block.minX, y: streetY }, end: { x: block.maxX, y: streetY } }
        ],
      });
      
      // Plots on both sides of street
      for (let side = 0; side < 2; side++) {
        const facing = side === 0 ? 'S' : 'N';
        let currentX = block.minX;
        let plotOnStreet = 1;
        
        while (currentX < block.maxX - 30) {
          const sizeKey = rng.pick(plotSizeKeys);
          const size = PLOT_SIZES[sizeKey];
          
          if (currentX + size.width > block.maxX) break;
          
          const minX = currentX;
          const maxX = currentX + size.width;
          const minY = side === 0 
            ? streetY + ROADS.street / 2 
            : streetY - ROADS.street / 2 - size.depth;
          const maxY = side === 0 
            ? streetY + ROADS.street / 2 + size.depth 
            : streetY - ROADS.street / 2;
          
          // Check bounds
          if (minY < block.minY || maxY > block.maxY) {
            currentX += size.width + 1;
            continue;
          }
          
          const features: string[] = [];
          if (plotOnStreet === 1 || currentX + size.width >= block.maxX - 30) features.push('corner');
          if (currentX < block.minX + 50) features.push('main-road');
          
          const { price, perMarla } = calculatePrice(size.marla, 'residential', features);
          
          plots.push({
            id: `plot-${plotId}`,
            block: block.name,
            number: plotId,
            street: streetName,
            type: 'residential',
            sizeKey,
            marla: size.marla,
            sqft: size.sqft,
            dimensions: { width: size.width, depth: size.depth },
            bounds: [minX, minY, maxX, maxY],
            polygon: [
              { x: minX, y: minY },
              { x: maxX, y: minY },
              { x: maxX, y: maxY },
              { x: minX, y: maxY },
            ],
            centroid: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
            features,
            facing: facing as any,
            status: pickStatus(),
            price,
            pricePerMarla: perMarla,
            paymentPlan: pickPaymentPlan(),
            demo: true,
          });
          plotId++;
          plotOnStreet++;
          
          currentX += size.width + 1;
        }
      }
    }
    
    // Add a park in each block
    const parkSize = 200;
    const parkX = block.minX + (blockWidth - parkSize) / 2;
    const parkY = block.minY + (blockHeight - parkSize) / 2;
    
    parks.push({
      id: `park-${block.name}`,
      name: `${block.name} Block Park`,
      bounds: [parkX, parkY, parkX + parkSize, parkY + parkSize],
      polygon: [
        { x: parkX, y: parkY },
        { x: parkX + parkSize, y: parkY },
        { x: parkX + parkSize, y: parkY + parkSize },
        { x: parkX, y: parkY + parkSize },
      ],
      centroid: { x: parkX + parkSize / 2, y: parkY + parkSize / 2 },
      features: ['trees', 'benches', 'walking-path', 'playground'],
    });
    
    // Mark nearby plots as park-facing
    for (const plot of plots) {
      if (plot.block === block.name) {
        const dist = Math.hypot(
          plot.centroid.x - (parkX + parkSize / 2),
          plot.centroid.y - (parkY + parkSize / 2)
        );
        if (dist < 250 && !plot.features.includes('park-facing')) {
          plot.features.push('park-facing');
          // Recalculate price with premium
          const { price, perMarla } = calculatePrice(plot.marla, plot.type, plot.features);
          plot.price = price;
          plot.pricePerMarla = perMarla;
        }
      }
    }
  }
  
  // Central Park (at intersection)
  const centralParkSize = 350;
  parks.push({
    id: 'park-central',
    name: 'Sapphire Central Park',
    bounds: [
      SOCIETY.centerX - centralParkSize / 2,
      SOCIETY.centerY - centralParkSize / 2,
      SOCIETY.centerX + centralParkSize / 2,
      SOCIETY.centerY + centralParkSize / 2,
    ],
    polygon: [
      { x: SOCIETY.centerX - centralParkSize / 2, y: SOCIETY.centerY - centralParkSize / 2 },
      { x: SOCIETY.centerX + centralParkSize / 2, y: SOCIETY.centerY - centralParkSize / 2 },
      { x: SOCIETY.centerX + centralParkSize / 2, y: SOCIETY.centerY + centralParkSize / 2 },
      { x: SOCIETY.centerX - centralParkSize / 2, y: SOCIETY.centerY + centralParkSize / 2 },
    ],
    centroid: { x: SOCIETY.centerX, y: SOCIETY.centerY },
    features: ['lake', 'trees', 'benches', 'jogging-track', 'flower-beds', 'fountain'],
  });
  
  // Amenities
  amenities.push(
    {
      id: 'amenity-mosque',
      name: 'Jamia Masjid Sapphire',
      type: 'mosque',
      bounds: [SOCIETY.centerX - 100, SOCIETY.height - 350, SOCIETY.centerX + 100, SOCIETY.height - 150],
      polygon: [
        { x: SOCIETY.centerX - 100, y: SOCIETY.height - 350 },
        { x: SOCIETY.centerX + 100, y: SOCIETY.height - 350 },
        { x: SOCIETY.centerX + 100, y: SOCIETY.height - 150 },
        { x: SOCIETY.centerX - 100, y: SOCIETY.height - 150 },
      ],
      centroid: { x: SOCIETY.centerX, y: SOCIETY.height - 250 },
      icon: '🕌',
    },
    {
      id: 'amenity-school',
      name: 'Sapphire Public School',
      type: 'school',
      bounds: [200, SOCIETY.height - 400, 450, SOCIETY.height - 200],
      polygon: [
        { x: 200, y: SOCIETY.height - 400 },
        { x: 450, y: SOCIETY.height - 400 },
        { x: 450, y: SOCIETY.height - 200 },
        { x: 200, y: SOCIETY.height - 200 },
      ],
      centroid: { x: 325, y: SOCIETY.height - 300 },
      icon: '🏫',
    },
    {
      id: 'amenity-hospital',
      name: 'Sapphire Medical Center',
      type: 'hospital',
      bounds: [SOCIETY.width - 400, SOCIETY.height - 400, SOCIETY.width - 150, SOCIETY.height - 200],
      polygon: [
        { x: SOCIETY.width - 400, y: SOCIETY.height - 400 },
        { x: SOCIETY.width - 150, y: SOCIETY.height - 400 },
        { x: SOCIETY.width - 150, y: SOCIETY.height - 200 },
        { x: SOCIETY.width - 400, y: SOCIETY.height - 200 },
      ],
      centroid: { x: SOCIETY.width - 275, y: SOCIETY.height - 300 },
      icon: '🏥',
    },
    {
      id: 'amenity-sports',
      name: 'Sports Complex',
      type: 'sports',
      bounds: [200, 350, 500, 600],
      polygon: [
        { x: 200, y: 350 },
        { x: 500, y: 350 },
        { x: 500, y: 600 },
        { x: 200, y: 600 },
      ],
      centroid: { x: 350, y: 475 },
      icon: '🏟️',
    },
    {
      id: 'amenity-community',
      name: 'Community Center',
      type: 'community',
      bounds: [SOCIETY.width - 450, 350, SOCIETY.width - 200, 550],
      polygon: [
        { x: SOCIETY.width - 450, y: 350 },
        { x: SOCIETY.width - 200, y: 350 },
        { x: SOCIETY.width - 200, y: 550 },
        { x: SOCIETY.width - 450, y: 550 },
      ],
      centroid: { x: SOCIETY.width - 325, y: 450 },
      icon: '🏛️',
    },
    {
      id: 'amenity-gate',
      name: 'Main Gate',
      type: 'gate',
      bounds: [SOCIETY.centerX - 60, 0, SOCIETY.centerX + 60, 50],
      polygon: [
        { x: SOCIETY.centerX - 60, y: 0 },
        { x: SOCIETY.centerX + 60, y: 0 },
        { x: SOCIETY.centerX + 60, y: 50 },
        { x: SOCIETY.centerX - 60, y: 50 },
      ],
      centroid: { x: SOCIETY.centerX, y: 25 },
      icon: '🚪',
    },
  );
  
  // Cluster status (make nearby plots have similar status)
  const statusClusters = 15;
  for (let i = 0; i < statusClusters; i++) {
    const clusterX = rng.range(0, SOCIETY.width);
    const clusterY = rng.range(0, SOCIETY.height);
    const clusterStatus = rng.pick(['sold', 'possession', 'reserved'] as const);
    const radius = rng.range(150, 400);
    
    for (const plot of plots) {
      const dist = Math.hypot(plot.centroid.x - clusterX, plot.centroid.y - clusterY);
      if (dist < radius && rng.next() > 0.4) {
        plot.status = clusterStatus;
      }
    }
  }
  
  return { plots, roads, parks, amenities };
}

function main() {
  console.log('Generating Sapphire Gardens society...');
  
  const { plots, roads, parks, amenities } = generatePlots();
  
  const society: Society = {
    name: 'Sapphire Gardens',
    tagline: 'Where Dreams Find Their Address',
    location: {
      city: 'Lahore',
      coordinates: { lat: 31.40, lng: 74.20 },
      description: 'Near Ring Road, Lahore (Demo Location)',
    },
    bounds: [0, 0, SOCIETY.width, SOCIETY.height],
    stats: {
      totalPlots: plots.length,
      totalArea: `${Math.round(SOCIETY.width * SOCIETY.height / 43560)} acres`,
      blocks: 4,
      parks: parks.length,
    },
    approvalBadge: 'LDA Approved (Demo)',
    demo: true,
    plots,
    roads,
    parks,
    amenities,
  };
  
  // Output paths
  const webDataDir = path.join(__dirname, '..', 'web', 'public', 'data');
  if (!fs.existsSync(webDataDir)) {
    fs.mkdirSync(webDataDir, { recursive: true });
  }
  
  // Write society.json
  const societyPath = path.join(webDataDir, 'society.json');
  fs.writeFileSync(societyPath, JSON.stringify(society, null, 2));
  console.log(`Wrote ${societyPath}`);
  
  // Also write GeoJSON for potential mapping
  const geoJson = {
    type: 'FeatureCollection',
    features: [
      ...plots.map(p => ({
        type: 'Feature',
        properties: { ...p, polygon: undefined },
        geometry: {
          type: 'Polygon',
          coordinates: [[...p.polygon.map(pt => [pt.x, pt.y]), [p.polygon[0].x, p.polygon[0].y]]],
        },
      })),
      ...parks.map(p => ({
        type: 'Feature',
        properties: { id: p.id, name: p.name, type: 'park', features: p.features },
        geometry: {
          type: 'Polygon',
          coordinates: [[...p.polygon.map(pt => [pt.x, pt.y]), [p.polygon[0].x, p.polygon[0].y]]],
        },
      })),
      ...amenities.map(a => ({
        type: 'Feature',
        properties: { id: a.id, name: a.name, type: a.type, icon: a.icon },
        geometry: {
          type: 'Polygon',
          coordinates: [[...a.polygon.map(pt => [pt.x, pt.y]), [a.polygon[0].x, a.polygon[0].y]]],
        },
      })),
    ],
  };
  
  const geoJsonPath = path.join(webDataDir, 'society.geojson');
  fs.writeFileSync(geoJsonPath, JSON.stringify(geoJson, null, 2));
  console.log(`Wrote ${geoJsonPath}`);
  
  // Stats
  console.log('\n📊 Society Statistics:');
  console.log(`   Total plots: ${plots.length}`);
  console.log(`   Residential: ${plots.filter(p => p.type === 'residential').length}`);
  console.log(`   Commercial: ${plots.filter(p => p.type === 'commercial').length}`);
  console.log(`   Parks: ${parks.length}`);
  console.log(`   Amenities: ${amenities.length}`);
  console.log(`   Roads: ${roads.length}`);
  console.log('\n   Status distribution:');
  for (const status of ['available', 'reserved', 'sold', 'possession']) {
    console.log(`     ${status}: ${plots.filter(p => p.status === status).length}`);
  }
  console.log('\n   Size distribution:');
  const sizeCounts: Record<string, number> = {};
  for (const p of plots) {
    sizeCounts[p.sizeKey] = (sizeCounts[p.sizeKey] || 0) + 1;
  }
  for (const [size, count] of Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`     ${size}: ${count}`);
  }
}

main();
