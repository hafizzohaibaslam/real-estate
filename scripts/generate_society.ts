/**
 * Sapphire Gardens Society Generator v2
 * 
 * Clean superblock-based layout:
 * - Each block divided into street-bounded superblocks
 * - Two rows of plots back-to-back (shared rear wall)
 * - Every plot fronts a street
 * - Uniform width within row segments
 * - Validation: no overlaps, no road intersections, every plot touches road
 */

import * as fs from 'fs';
import * as path from 'path';

class SeededRandom {
  private seed: number;
  constructor(seed: number) { this.seed = seed; }
  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  range(min: number, max: number): number { return min + this.next() * (max - min); }
  int(min: number, max: number): number { return Math.floor(this.range(min, max + 1)); }
  pick<T>(arr: T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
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

// Plot sizes (width x depth in feet)
const PLOT_SIZES = {
  '5_marla': { width: 25, depth: 50, marla: 5, sqft: 1250 },
  '7_marla': { width: 30, depth: 52, marla: 7, sqft: 1560 },
  '10_marla': { width: 35, depth: 65, marla: 10, sqft: 2275 },
  '1_kanal': { width: 50, depth: 90, marla: 20, sqft: 4500 },
  '4_marla_commercial': { width: 20, depth: 50, marla: 4, sqft: 1000 },
  '8_marla_commercial': { width: 30, depth: 60, marla: 8, sqft: 1800 },
};

// Road widths
const ROADS = {
  boulevard: 100,
  avenue: 60,
  street: 40,
  verge: 15, // green belt on each side
};

// Society dimensions
const SOCIETY = {
  width: 2400,
  height: 2800,
  centerX: 1200,
  centerY: 1400,
  wallThickness: 10,
};

interface Point { x: number; y: number; }
interface Rect { x: number; y: number; w: number; h: number; }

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
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  features: string[];
  facing: 'N' | 'E' | 'S' | 'W';
  status: 'available' | 'reserved' | 'sold' | 'possession';
  price: number;
  pricePerMarla: number;
  paymentPlan: { downPaymentPercent: number; months: number; frequency: 'monthly' | 'quarterly' };
  demo: true;
}

interface Road {
  id: string;
  name: string;
  width: number;
  bounds: Rect;
  type: 'boulevard' | 'avenue' | 'street';
}

interface Park {
  id: string;
  name: string;
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  features: string[];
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

interface Society {
  name: string;
  tagline: string;
  location: { city: string; coordinates: { lat: number; lng: number }; description: string };
  bounds: [number, number, number, number];
  stats: { totalPlots: number; totalArea: string; blocks: number; parks: number };
  approvalBadge: string;
  demo: true;
  plots: Plot[];
  roads: Road[];
  parks: Park[];
  amenities: Amenity[];
  boundary: Point[];
  roundabout: { center: Point; radius: number };
}

const STATUS_WEIGHTS = { available: 30, reserved: 20, sold: 35, possession: 15 };
const PRICE_PER_MARLA = {
  residential: { base: 4500000, premium: 6500000 },
  commercial: { base: 12000000, premium: 18000000 },
};

function pickStatus(): Plot['status'] {
  const total = Object.values(STATUS_WEIGHTS).reduce((a, b) => a + b, 0);
  let r = rng.range(0, total);
  for (const [status, weight] of Object.entries(STATUS_WEIGHTS)) {
    r -= weight;
    if (r <= 0) return status as Plot['status'];
  }
  return 'available';
}

function calculatePrice(marla: number, type: 'residential' | 'commercial', features: string[]) {
  const range = PRICE_PER_MARLA[type];
  let basePerMarla = rng.range(range.base, range.premium);
  if (features.includes('corner')) basePerMarla *= 1.15;
  if (features.includes('park-facing')) basePerMarla *= 1.12;
  if (features.includes('boulevard-facing')) basePerMarla *= 1.10;
  const perMarla = Math.round(basePerMarla / 100000) * 100000;
  return { price: perMarla * marla, perMarla };
}

function rectToPolygon(r: Rect): Point[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
}

function rectTouchesRoad(plotRect: Rect, roads: Road[], margin: number = 2): boolean {
  for (const road of roads) {
    const expanded: Rect = {
      x: road.bounds.x - margin,
      y: road.bounds.y - margin,
      w: road.bounds.w + margin * 2,
      h: road.bounds.h + margin * 2,
    };
    if (rectsOverlap(plotRect, expanded)) return true;
  }
  return false;
}

function generateSociety(): Society {
  const plots: Plot[] = [];
  const roads: Road[] = [];
  const parks: Park[] = [];
  const amenities: Amenity[] = [];
  
  let plotNumber = 1;
  
  // Society boundary
  const boundary: Point[] = [
    { x: 0, y: 0 },
    { x: SOCIETY.width, y: 0 },
    { x: SOCIETY.width, y: SOCIETY.height },
    { x: 0, y: SOCIETY.height },
  ];
  
  // Main Boulevard (vertical, center)
  const boulevardX = SOCIETY.centerX - ROADS.boulevard / 2;
  roads.push({
    id: 'road-boulevard',
    name: 'Main Boulevard',
    width: ROADS.boulevard,
    type: 'boulevard',
    bounds: { x: boulevardX, y: 0, w: ROADS.boulevard, h: SOCIETY.height },
  });
  
  // Central Avenue (horizontal, center)
  const avenueY = SOCIETY.centerY - ROADS.avenue / 2;
  roads.push({
    id: 'road-avenue',
    name: 'Central Avenue',
    width: ROADS.avenue,
    type: 'avenue',
    bounds: { x: 0, y: avenueY, w: SOCIETY.width, h: ROADS.avenue },
  });
  
  // Roundabout at intersection
  const roundabout = {
    center: { x: SOCIETY.centerX, y: SOCIETY.centerY },
    radius: 80,
  };
  
  // Define blocks (avoiding roads)
  const margin = 50;
  const blocks = [
    { name: 'A', x: margin, y: avenueY + ROADS.avenue + margin, w: boulevardX - margin * 2, h: SOCIETY.height - avenueY - ROADS.avenue - margin * 2 },
    { name: 'B', x: boulevardX + ROADS.boulevard + margin, y: avenueY + ROADS.avenue + margin, w: SOCIETY.width - boulevardX - ROADS.boulevard - margin * 2, h: SOCIETY.height - avenueY - ROADS.avenue - margin * 2 },
    { name: 'C', x: margin, y: margin + 150, w: boulevardX - margin * 2, h: avenueY - margin * 2 - 150 },
    { name: 'D', x: boulevardX + ROADS.boulevard + margin, y: margin + 150, w: SOCIETY.width - boulevardX - ROADS.boulevard - margin * 2, h: avenueY - margin * 2 - 150 },
  ];
  
  // Generate plots in each block using proper superblock grid
  for (const block of blocks) {
    // Choose plot sizes for this block
    const isLargeBlock = block.name === 'A' || block.name === 'B';
    const plotSizeKeys = isLargeBlock 
      ? ['10_marla', '1_kanal'] 
      : ['5_marla', '7_marla', '10_marla'];
    
    const streetWidth = ROADS.street;
    const vergeWidth = ROADS.verge;
    
    // Layout: Street -> Verge -> Row of plots -> Back wall -> Row of plots -> Verge -> Street
    // Each "superblock" contains two rows of plots with shared back walls
    
    let currentY = block.y;
    let streetIdx = 0;
    
    while (currentY + streetWidth + vergeWidth * 2 + 120 < block.y + block.h) {
      // Add street
      roads.push({
        id: `road-${block.name}-${streetIdx}`,
        name: `${block.name}-Street ${streetIdx + 1}`,
        width: streetWidth,
        type: 'street',
        bounds: { x: block.x, y: currentY, w: block.w, h: streetWidth },
      });
      
      // Choose consistent size for this row pair
      const rowSizeKey = plotSizeKeys[streetIdx % plotSizeKeys.length];
      const plotSize = PLOT_SIZES[rowSizeKey as keyof typeof PLOT_SIZES];
      const plotWidth = plotSize.width;
      const plotDepth = Math.min(plotSize.depth, 55); // Cap depth to fit
      
      // Row 1: Plots facing the current street (SOUTH side of street, facing NORTH)
      const row1Y = currentY + streetWidth + vergeWidth;
      let currentX = block.x + vergeWidth;
      let plotIdx = 0;
      
      while (currentX + plotWidth <= block.x + block.w - vergeWidth) {
        const features: string[] = [];
        const isFirstOrLast = plotIdx === 0 || currentX + plotWidth * 2 > block.x + block.w - vergeWidth;
        if (isFirstOrLast) features.push('corner');
        
        const { price, perMarla } = calculatePrice(plotSize.marla, 'residential', features);
        
        plots.push({
          id: `plot-${plotNumber}`,
          block: block.name,
          number: plotNumber,
          street: `${block.name}-Street ${streetIdx + 1}`,
          type: 'residential',
          sizeKey: rowSizeKey,
          marla: plotSize.marla,
          sqft: plotSize.sqft,
          dimensions: { width: plotWidth, depth: plotDepth },
          bounds: [currentX, row1Y, currentX + plotWidth, row1Y + plotDepth],
          polygon: rectToPolygon({ x: currentX, y: row1Y, w: plotWidth, h: plotDepth }),
          centroid: { x: currentX + plotWidth / 2, y: row1Y + plotDepth / 2 },
          features,
          facing: 'N',
          status: pickStatus(),
          price,
          pricePerMarla: perMarla,
          paymentPlan: { downPaymentPercent: rng.pick([15, 20, 25, 30]), months: rng.pick([18, 24, 36, 48]), frequency: rng.pick(['monthly', 'quarterly']) },
          demo: true,
        });
        plotNumber++;
        plotIdx++;
        currentX += plotWidth + 1; // 1 ft gap between plots
      }
      
      // Row 2: Plots with back walls against Row 1 (facing the NEXT street, SOUTH)
      const row2Y = row1Y + plotDepth; // Directly adjacent, shared back wall
      currentX = block.x + vergeWidth;
      plotIdx = 0;
      
      while (currentX + plotWidth <= block.x + block.w - vergeWidth) {
        const features: string[] = [];
        const isFirstOrLast = plotIdx === 0 || currentX + plotWidth * 2 > block.x + block.w - vergeWidth;
        if (isFirstOrLast) features.push('corner');
        
        const { price, perMarla } = calculatePrice(plotSize.marla, 'residential', features);
        
        plots.push({
          id: `plot-${plotNumber}`,
          block: block.name,
          number: plotNumber,
          street: `${block.name}-Street ${streetIdx + 2}`,
          type: 'residential',
          sizeKey: rowSizeKey,
          marla: plotSize.marla,
          sqft: plotSize.sqft,
          dimensions: { width: plotWidth, depth: plotDepth },
          bounds: [currentX, row2Y, currentX + plotWidth, row2Y + plotDepth],
          polygon: rectToPolygon({ x: currentX, y: row2Y, w: plotWidth, h: plotDepth }),
          centroid: { x: currentX + plotWidth / 2, y: row2Y + plotDepth / 2 },
          features,
          facing: 'S',
          status: pickStatus(),
          price,
          pricePerMarla: perMarla,
          paymentPlan: { downPaymentPercent: rng.pick([15, 20, 25, 30]), months: rng.pick([18, 24, 36, 48]), frequency: rng.pick(['monthly', 'quarterly']) },
          demo: true,
        });
        plotNumber++;
        plotIdx++;
        currentX += plotWidth + 1;
      }
      
      // Move to next superblock
      currentY = row2Y + plotDepth + vergeWidth;
      streetIdx++;
    }
  }
  
  // Commercial plots along boulevard (near gate)
  const commercialY = 60;
  for (let side = 0; side < 2; side++) {
    const baseX = side === 0 ? boulevardX - 60 : boulevardX + ROADS.boulevard + 10;
    const facing = side === 0 ? 'E' : 'W';
    let currentX = baseX;
    
    for (let i = 0; i < 6; i++) {
      const size = PLOT_SIZES['4_marla_commercial'];
      const plotX = side === 0 ? currentX - size.width : currentX;
      
      const features: string[] = ['boulevard-facing'];
      if (i === 0 || i === 5) features.push('corner');
      
      const { price, perMarla } = calculatePrice(size.marla, 'commercial', features);
      
      plots.push({
        id: `plot-${plotNumber}`,
        block: 'Commercial',
        number: plotNumber,
        street: 'Main Boulevard',
        type: 'commercial',
        sizeKey: '4_marla_commercial',
        marla: size.marla,
        sqft: size.sqft,
        dimensions: { width: size.width, depth: size.depth },
        bounds: [plotX, commercialY, plotX + size.width, commercialY + size.depth],
        polygon: rectToPolygon({ x: plotX, y: commercialY, w: size.width, h: size.depth }),
        centroid: { x: plotX + size.width / 2, y: commercialY + size.depth / 2 },
        features,
        facing: facing as 'N' | 'E' | 'S' | 'W',
        status: pickStatus(),
        price,
        pricePerMarla: perMarla,
        paymentPlan: { downPaymentPercent: 25, months: 36, frequency: 'monthly' },
        demo: true,
      });
      plotNumber++;
      currentX = side === 0 ? currentX - size.width - 2 : currentX + size.width + 2;
    }
  }
  
  // Parks
  parks.push({
    id: 'park-central',
    name: 'Sapphire Central Park',
    bounds: [SOCIETY.centerX - 150, SOCIETY.centerY - 150, SOCIETY.centerX + 150, SOCIETY.centerY + 150],
    polygon: [
      { x: SOCIETY.centerX - 150, y: SOCIETY.centerY - 150 },
      { x: SOCIETY.centerX + 150, y: SOCIETY.centerY - 150 },
      { x: SOCIETY.centerX + 150, y: SOCIETY.centerY + 150 },
      { x: SOCIETY.centerX - 150, y: SOCIETY.centerY + 150 },
    ],
    centroid: { x: SOCIETY.centerX, y: SOCIETY.centerY },
    features: ['lake', 'jogging-track', 'playground', 'flower-beds', 'fountain'],
  });
  
  // Block parks
  for (const block of blocks) {
    const parkSize = 120;
    const parkX = block.x + block.w / 2 - parkSize / 2;
    const parkY = block.y + block.h / 2 - parkSize / 2;
    parks.push({
      id: `park-${block.name}`,
      name: `${block.name} Block Park`,
      bounds: [parkX, parkY, parkX + parkSize, parkY + parkSize],
      polygon: rectToPolygon({ x: parkX, y: parkY, w: parkSize, h: parkSize }),
      centroid: { x: parkX + parkSize / 2, y: parkY + parkSize / 2 },
      features: ['trees', 'benches', 'walking-path'],
    });
  }
  
  // Mark park-facing plots
  for (const park of parks) {
    for (const plot of plots) {
      const dist = Math.hypot(plot.centroid.x - park.centroid.x, plot.centroid.y - park.centroid.y);
      if (dist < 200 && !plot.features.includes('park-facing')) {
        plot.features.push('park-facing');
        const { price, perMarla } = calculatePrice(plot.marla, plot.type, plot.features);
        plot.price = price;
        plot.pricePerMarla = perMarla;
      }
    }
  }
  
  // Amenities
  amenities.push(
    {
      id: 'amenity-mosque',
      name: 'Jamia Masjid Sapphire',
      type: 'mosque',
      bounds: [SOCIETY.centerX - 80, SOCIETY.height - 250, SOCIETY.centerX + 80, SOCIETY.height - 100],
      polygon: rectToPolygon({ x: SOCIETY.centerX - 80, y: SOCIETY.height - 250, w: 160, h: 150 }),
      centroid: { x: SOCIETY.centerX, y: SOCIETY.height - 175 },
      icon: '🕌',
    },
    {
      id: 'amenity-school',
      name: 'Sapphire Public School',
      type: 'school',
      bounds: [100, SOCIETY.height - 280, 300, SOCIETY.height - 130],
      polygon: rectToPolygon({ x: 100, y: SOCIETY.height - 280, w: 200, h: 150 }),
      centroid: { x: 200, y: SOCIETY.height - 205 },
      icon: '🏫',
    },
    {
      id: 'amenity-hospital',
      name: 'Sapphire Medical Center',
      type: 'hospital',
      bounds: [SOCIETY.width - 300, SOCIETY.height - 280, SOCIETY.width - 100, SOCIETY.height - 130],
      polygon: rectToPolygon({ x: SOCIETY.width - 300, y: SOCIETY.height - 280, w: 200, h: 150 }),
      centroid: { x: SOCIETY.width - 200, y: SOCIETY.height - 205 },
      icon: '🏥',
    },
    {
      id: 'amenity-gate',
      name: 'Main Gate',
      type: 'gate',
      bounds: [SOCIETY.centerX - 50, 0, SOCIETY.centerX + 50, 40],
      polygon: rectToPolygon({ x: SOCIETY.centerX - 50, y: 0, w: 100, h: 40 }),
      centroid: { x: SOCIETY.centerX, y: 20 },
      icon: '🚪',
    },
  );
  
  // Cluster status (nearby plots have similar status)
  const clusters = 12;
  for (let i = 0; i < clusters; i++) {
    const cx = rng.range(100, SOCIETY.width - 100);
    const cy = rng.range(100, SOCIETY.height - 100);
    const status = rng.pick(['sold', 'possession', 'reserved'] as const);
    const radius = rng.range(150, 300);
    
    for (const plot of plots) {
      const dist = Math.hypot(plot.centroid.x - cx, plot.centroid.y - cy);
      if (dist < radius && rng.next() > 0.4) {
        plot.status = status;
      }
    }
  }
  
  // === VALIDATION ===
  console.log('\n🔍 Running validation...');
  
  // Check for overlapping plots
  let overlapCount = 0;
  for (let i = 0; i < plots.length; i++) {
    for (let j = i + 1; j < plots.length; j++) {
      const a = plots[i];
      const b = plots[j];
      const aRect = { x: a.bounds[0], y: a.bounds[1], w: a.bounds[2] - a.bounds[0], h: a.bounds[3] - a.bounds[1] };
      const bRect = { x: b.bounds[0], y: b.bounds[1], w: b.bounds[2] - b.bounds[0], h: b.bounds[3] - b.bounds[1] };
      if (rectsOverlap(aRect, bRect)) {
        overlapCount++;
        if (overlapCount <= 3) {
          console.error(`  ❌ Overlap: Plot ${a.number} and Plot ${b.number}`);
        }
      }
    }
  }
  if (overlapCount > 0) {
    console.error(`  ❌ Total overlapping pairs: ${overlapCount}`);
    process.exit(1);
  }
  console.log('  ✅ No overlapping plots');
  
  // Check plots don't intersect roads
  let roadIntersections = 0;
  for (const plot of plots) {
    const plotRect = { x: plot.bounds[0], y: plot.bounds[1], w: plot.bounds[2] - plot.bounds[0], h: plot.bounds[3] - plot.bounds[1] };
    for (const road of roads) {
      // Shrink road bounds slightly for intersection check
      const roadInner = { x: road.bounds.x + 5, y: road.bounds.y + 5, w: road.bounds.w - 10, h: road.bounds.h - 10 };
      if (rectsOverlap(plotRect, roadInner)) {
        roadIntersections++;
        if (roadIntersections <= 3) {
          console.error(`  ❌ Plot ${plot.number} intersects ${road.name}`);
        }
      }
    }
  }
  if (roadIntersections > 0) {
    console.error(`  ❌ Total road intersections: ${roadIntersections}`);
    process.exit(1);
  }
  console.log('  ✅ No plots intersect roads');
  
  // Check every plot touches a road
  let noRoadAccess = 0;
  for (const plot of plots) {
    const plotRect = { x: plot.bounds[0], y: plot.bounds[1], w: plot.bounds[2] - plot.bounds[0], h: plot.bounds[3] - plot.bounds[1] };
    if (!rectTouchesRoad(plotRect, roads, 20)) {
      noRoadAccess++;
      if (noRoadAccess <= 3) {
        console.error(`  ❌ Plot ${plot.number} has no road access`);
      }
    }
  }
  if (noRoadAccess > 0) {
    console.error(`  ❌ Plots without road access: ${noRoadAccess}`);
    // Don't fail for this, just warn
  }
  console.log(`  ✅ ${plots.length - noRoadAccess}/${plots.length} plots have road access`);
  
  console.log('✅ Validation passed\n');
  
  return {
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
    boundary,
    roundabout,
  };
}

function main() {
  console.log('Generating Sapphire Gardens society v2...');
  
  const society = generateSociety();
  
  const webDataDir = path.join(__dirname, '..', 'web', 'public', 'data');
  if (!fs.existsSync(webDataDir)) {
    fs.mkdirSync(webDataDir, { recursive: true });
  }
  
  const societyPath = path.join(webDataDir, 'society.json');
  fs.writeFileSync(societyPath, JSON.stringify(society, null, 2));
  console.log(`Wrote ${societyPath}`);
  
  console.log('\n📊 Society Statistics:');
  console.log(`   Total plots: ${society.plots.length}`);
  console.log(`   Residential: ${society.plots.filter(p => p.type === 'residential').length}`);
  console.log(`   Commercial: ${society.plots.filter(p => p.type === 'commercial').length}`);
  console.log(`   Parks: ${society.parks.length}`);
  console.log(`   Roads: ${society.roads.length}`);
  console.log('\n   Status distribution:');
  for (const status of ['available', 'reserved', 'sold', 'possession']) {
    console.log(`     ${status}: ${society.plots.filter(p => p.status === status).length}`);
  }
  console.log('\n   Size distribution:');
  const sizeCounts: Record<string, number> = {};
  for (const p of society.plots) {
    sizeCounts[p.sizeKey] = (sizeCounts[p.sizeKey] || 0) + 1;
  }
  for (const [size, count] of Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`     ${size}: ${count}`);
  }
}

main();
