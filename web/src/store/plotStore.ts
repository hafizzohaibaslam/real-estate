import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ViewMode = 'landing' | 'masterplan' | '3d-model' | 'park-view' | 'walk';
export type PlotStatus = 'available' | 'reserved' | 'sold' | 'possession';
export type PlotType = 'residential' | 'commercial';

export interface Point {
  x: number;
  y: number;
}

export interface Plot {
  id: string;
  block: string;
  number: number;
  street: string;
  type: PlotType;
  sizeKey: string;
  marla: number;
  sqft: number;
  dimensions: { width: number; depth: number };
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  features: string[];
  facing: 'N' | 'E' | 'S' | 'W';
  status: PlotStatus;
  price: number;
  pricePerMarla: number;
  paymentPlan: {
    downPaymentPercent: number;
    months: number;
    frequency: 'monthly' | 'quarterly';
  };
  demo: true;
}

export interface Road {
  id: string;
  name: string;
  width: number;
  bounds: { x: number; y: number; w: number; h: number };
  type: 'boulevard' | 'avenue' | 'street';
}

export interface Park {
  id: string;
  name: string;
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  features: string[];
}

export interface Amenity {
  id: string;
  name: string;
  type: string;
  bounds: [number, number, number, number];
  polygon: Point[];
  centroid: Point;
  icon: string;
}

export interface Society {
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
  boundary: Point[];
  roundabout: { center: Point; radius: number };
}

export interface FilterState {
  searchQuery: string;
  blocks: string[];
  statuses: PlotStatus[];
  types: PlotType[];
  sizeRange: [number, number];
  priceRange: [number, number];
  features: string[];
  facing: string[];
}

interface PlotStore {
  society: Society | null;
  viewMode: ViewMode;
  selectedPlot: Plot | null;
  hoveredPlot: Plot | null;
  comparePlots: Plot[];
  shortlist: string[];
  filters: FilterState;
  cameraTarget: Point | null;
  walkPosition: Point;
  
  setSociety: (society: Society) => void;
  setViewMode: (mode: ViewMode) => void;
  setSelectedPlot: (plot: Plot | null) => void;
  setHoveredPlot: (plot: Plot | null) => void;
  addToCompare: (plot: Plot) => void;
  removeFromCompare: (plotId: string) => void;
  clearCompare: () => void;
  toggleShortlist: (plotId: string) => void;
  setFilters: (filters: Partial<FilterState>) => void;
  resetFilters: () => void;
  setCameraTarget: (target: Point | null) => void;
  setWalkPosition: (pos: Point) => void;
  
  getFilteredPlots: () => Plot[];
  getStatusCounts: () => Record<PlotStatus, number>;
  getBlockCounts: () => Record<string, number>;
  getSizeCounts: () => Record<string, number>;
  isShortlisted: (plotId: string) => boolean;
  getPlotById: (id: string) => Plot | undefined;
}

export const STATUS_COLORS: Record<PlotStatus, string> = {
  available: '#22c55e',
  reserved: '#f59e0b',
  sold: '#ef4444',
  possession: '#3b82f6',
};

export const STATUS_LABELS: Record<PlotStatus, string> = {
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
  possession: 'Possession',
};

const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  blocks: [],
  statuses: [],
  types: [],
  sizeRange: [0, 50],
  priceRange: [0, 500000000],
  features: [],
  facing: [],
};

export const useStore = create<PlotStore>()(
  persist(
    (set, get) => ({
      society: null,
      viewMode: 'landing',
      selectedPlot: null,
      hoveredPlot: null,
      comparePlots: [],
      shortlist: [],
      filters: DEFAULT_FILTERS,
      cameraTarget: null,
      walkPosition: { x: 1400, y: 100 },
      
      setSociety: (society) => set({ society }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setSelectedPlot: (plot) => set({ selectedPlot: plot }),
      setHoveredPlot: (plot) => set({ hoveredPlot: plot }),
      
      addToCompare: (plot) => {
        const current = get().comparePlots;
        if (current.length < 3 && !current.find(p => p.id === plot.id)) {
          set({ comparePlots: [...current, plot] });
        }
      },
      
      removeFromCompare: (plotId) => {
        set({ comparePlots: get().comparePlots.filter(p => p.id !== plotId) });
      },
      
      clearCompare: () => set({ comparePlots: [] }),
      
      toggleShortlist: (plotId) => {
        const current = get().shortlist;
        if (current.includes(plotId)) {
          set({ shortlist: current.filter(id => id !== plotId) });
        } else {
          set({ shortlist: [...current, plotId] });
        }
      },
      
      setFilters: (filters) => {
        set({ filters: { ...get().filters, ...filters } });
      },
      
      resetFilters: () => set({ filters: DEFAULT_FILTERS }),
      
      setCameraTarget: (target) => set({ cameraTarget: target }),
      setWalkPosition: (pos) => set({ walkPosition: pos }),
      
      getFilteredPlots: () => {
        const { society, filters } = get();
        if (!society) return [];
        
        return society.plots.filter((plot) => {
          if (filters.searchQuery) {
            const q = filters.searchQuery.toLowerCase();
            const matchId = plot.id.toLowerCase().includes(q);
            const matchNumber = String(plot.number).includes(q);
            const matchBlock = plot.block.toLowerCase().includes(q);
            const matchStreet = plot.street.toLowerCase().includes(q);
            if (!matchId && !matchNumber && !matchBlock && !matchStreet) return false;
          }
          
          if (filters.blocks.length > 0 && !filters.blocks.includes(plot.block)) {
            return false;
          }
          
          if (filters.statuses.length > 0 && !filters.statuses.includes(plot.status)) {
            return false;
          }
          
          if (filters.types.length > 0 && !filters.types.includes(plot.type)) {
            return false;
          }
          
          if (plot.marla < filters.sizeRange[0] || plot.marla > filters.sizeRange[1]) {
            return false;
          }
          
          if (plot.price < filters.priceRange[0] || plot.price > filters.priceRange[1]) {
            return false;
          }
          
          if (filters.features.length > 0) {
            const hasFeature = filters.features.some(f => plot.features.includes(f));
            if (!hasFeature) return false;
          }
          
          if (filters.facing.length > 0 && !filters.facing.includes(plot.facing)) {
            return false;
          }
          
          return true;
        });
      },
      
      getStatusCounts: () => {
        const { society } = get();
        if (!society) return { available: 0, reserved: 0, sold: 0, possession: 0 };
        
        const counts: Record<PlotStatus, number> = { available: 0, reserved: 0, sold: 0, possession: 0 };
        for (const plot of society.plots) {
          counts[plot.status]++;
        }
        return counts;
      },
      
      getBlockCounts: () => {
        const { society } = get();
        if (!society) return {};
        
        const counts: Record<string, number> = {};
        for (const plot of society.plots) {
          counts[plot.block] = (counts[plot.block] || 0) + 1;
        }
        return counts;
      },
      
      getSizeCounts: () => {
        const { society } = get();
        if (!society) return {};
        
        const counts: Record<string, number> = {};
        for (const plot of society.plots) {
          counts[plot.sizeKey] = (counts[plot.sizeKey] || 0) + 1;
        }
        return counts;
      },
      
      isShortlisted: (plotId) => get().shortlist.includes(plotId),
      
      getPlotById: (id) => get().society?.plots.find(p => p.id === id),
    }),
    {
      name: 'sapphire-gardens-store',
      partialize: (state) => ({
        shortlist: state.shortlist,
      }),
    }
  )
);

export function formatPrice(price: number): string {
  if (price >= 10000000) {
    return `₨ ${(price / 10000000).toFixed(2)} Cr`;
  } else if (price >= 100000) {
    return `₨ ${(price / 100000).toFixed(1)} Lac`;
  }
  return `₨ ${price.toLocaleString()}`;
}

export function formatArea(marla: number): string {
  if (marla >= 20) {
    const kanal = marla / 20;
    return kanal === 1 ? '1 Kanal' : `${kanal} Kanal`;
  }
  return `${marla} Marla`;
}
