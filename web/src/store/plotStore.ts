import { create } from 'zustand';

export type ViewMode = 'masterplan' | '3d-model' | 'park-view';
export type PlotStatus = 'available' | 'reserved' | 'sold' | 'unavailable' | 'park';

export interface PlotFeature {
  type: 'Feature';
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
  properties: {
    id: number;
    plot_no: string | null;
    display_number: string;
    type: string;
    status: PlotStatus;
    status_label: string;
    area_sqft: number;
    area_marla: number;
    area_label: string;
    centroid: [number, number];
    bounds: [number, number, number, number];
    verified: boolean;
    confidence?: number;
  };
}

export interface PlotData {
  type: 'FeatureCollection';
  metadata: {
    block: string;
    description: string;
    image: {
      width: number;
      height: number;
      path: string;
    };
    stats: {
      total_plots: number;
      total_parks: number;
      ocr_success: number;
    };
    status_counts: Record<string, number>;
  };
  features: PlotFeature[];
}

interface PlotStore {
  data: PlotData | null;
  viewMode: ViewMode;
  selectedPlot: PlotFeature | null;
  hoveredPlot: PlotFeature | null;
  searchQuery: string;
  statusFilter: PlotStatus[];
  typeFilter: string[];
  sizeFilter: [number, number];
  isLabelMode: boolean;
  labeledPlots: Record<number, string>;
  
  setData: (data: PlotData) => void;
  setViewMode: (mode: ViewMode) => void;
  setSelectedPlot: (plot: PlotFeature | null) => void;
  setHoveredPlot: (plot: PlotFeature | null) => void;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (statuses: PlotStatus[]) => void;
  setTypeFilter: (types: string[]) => void;
  setSizeFilter: (range: [number, number]) => void;
  setLabelMode: (enabled: boolean) => void;
  setPlotLabel: (plotId: number, label: string) => void;
  exportLabels: () => string;
  importLabels: (json: string) => void;
  
  getFilteredPlots: () => PlotFeature[];
  getStatusCounts: () => Record<string, number>;
}

const STATUS_COLORS: Record<PlotStatus, string> = {
  available: '#22c55e',
  reserved: '#f59e0b',
  sold: '#ef4444',
  unavailable: '#6b7280',
  park: '#10b981',
};

export const useStore = create<PlotStore>((set, get) => ({
  data: null,
  viewMode: 'masterplan',
  selectedPlot: null,
  hoveredPlot: null,
  searchQuery: '',
  statusFilter: [],
  typeFilter: [],
  sizeFilter: [0, 100],
  isLabelMode: false,
  labeledPlots: {},
  
  setData: (data) => set({ data }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setSelectedPlot: (plot) => set({ selectedPlot: plot }),
  setHoveredPlot: (plot) => set({ hoveredPlot: plot }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setStatusFilter: (statuses) => set({ statusFilter: statuses }),
  setTypeFilter: (types) => set({ typeFilter: types }),
  setSizeFilter: (range) => set({ sizeFilter: range }),
  setLabelMode: (enabled) => set({ isLabelMode: enabled }),
  
  setPlotLabel: (plotId, label) => {
    const labels = { ...get().labeledPlots, [plotId]: label };
    set({ labeledPlots: labels });
    if (typeof window !== 'undefined') {
      localStorage.setItem('plotLabels', JSON.stringify(labels));
    }
  },
  
  exportLabels: () => {
    const labels = get().labeledPlots;
    return JSON.stringify(labels, null, 2);
  },
  
  importLabels: (json) => {
    try {
      const labels = JSON.parse(json);
      set({ labeledPlots: labels });
      if (typeof window !== 'undefined') {
        localStorage.setItem('plotLabels', JSON.stringify(labels));
      }
    } catch (e) {
      console.error('Invalid labels JSON');
    }
  },
  
  getFilteredPlots: () => {
    const { data, searchQuery, statusFilter, typeFilter, sizeFilter } = get();
    if (!data) return [];
    
    return data.features.filter((plot) => {
      const props = plot.properties;
      
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesNumber = props.display_number.toLowerCase().includes(q) ||
          (props.plot_no && props.plot_no.toString().includes(q));
        if (!matchesNumber) return false;
      }
      
      if (statusFilter.length > 0 && !statusFilter.includes(props.status)) {
        return false;
      }
      
      if (typeFilter.length > 0 && !typeFilter.includes(props.type)) {
        return false;
      }
      
      if (props.area_marla < sizeFilter[0] || props.area_marla > sizeFilter[1]) {
        return false;
      }
      
      return true;
    });
  },
  
  getStatusCounts: () => {
    const { data } = get();
    if (!data) return {};
    return data.metadata.status_counts;
  },
}));

export { STATUS_COLORS };
