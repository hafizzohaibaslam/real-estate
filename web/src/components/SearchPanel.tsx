'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, PlotStatus, STATUS_COLORS, STATUS_LABELS, formatPrice } from '@/store/plotStore';
import { Search, Filter, ChevronDown, X, Check, SlidersHorizontal } from 'lucide-react';

export function SearchPanel() {
  const { 
    society, filters, setFilters, resetFilters, getFilteredPlots, getStatusCounts 
  } = useStore();
  const [isExpanded, setIsExpanded] = useState(false);
  
  if (!society) return null;
  
  const filteredPlots = getFilteredPlots();
  const statusCounts = getStatusCounts();
  const blocks = [...new Set(society.plots.map(p => p.block))].sort();
  const hasActiveFilters = filters.searchQuery || filters.blocks.length > 0 || 
    filters.statuses.length > 0 || filters.types.length > 0 || filters.features.length > 0;
  
  const toggleStatus = (status: PlotStatus) => {
    if (filters.statuses.includes(status)) {
      setFilters({ statuses: filters.statuses.filter(s => s !== status) });
    } else {
      setFilters({ statuses: [...filters.statuses, status] });
    }
  };
  
  const toggleBlock = (block: string) => {
    if (filters.blocks.includes(block)) {
      setFilters({ blocks: filters.blocks.filter(b => b !== block) });
    } else {
      setFilters({ blocks: [...filters.blocks, block] });
    }
  };
  
  const toggleFeature = (feature: string) => {
    if (filters.features.includes(feature)) {
      setFilters({ features: filters.features.filter(f => f !== feature) });
    } else {
      setFilters({ features: [...filters.features, feature] });
    }
  };
  
  return (
    <div className="absolute top-4 left-4 z-20 w-80 max-w-[calc(100vw-2rem)]">
      <motion.div
        layout
        className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden"
      >
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search plot number, block..."
              value={filters.searchQuery}
              onChange={(e) => setFilters({ searchQuery: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </div>
          
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full mt-3 flex items-center justify-between px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              More filters
              {hasActiveFilters && (
                <span className="w-5 h-5 bg-emerald-500 text-white text-xs rounded-full flex items-center justify-center">
                  !
                </span>
              )}
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
        
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-gray-100"
            >
              <div className="p-4 space-y-5 max-h-[60vh] overflow-y-auto">
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">
                    Status
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(STATUS_COLORS) as PlotStatus[]).map((status) => (
                      <button
                        key={status}
                        onClick={() => toggleStatus(status)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                          filters.statuses.includes(status)
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                        } border`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[status] }}
                        />
                        {STATUS_LABELS[status]}
                        <span className="text-xs opacity-60">({statusCounts[status]})</span>
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">
                    Block
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {blocks.map((block) => (
                      <button
                        key={block}
                        onClick={() => toggleBlock(block)}
                        className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                          filters.blocks.includes(block)
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                        } border`}
                      >
                        {block}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">
                    Type
                  </label>
                  <div className="flex gap-2">
                    {['residential', 'commercial'].map((type) => (
                      <button
                        key={type}
                        onClick={() => setFilters({ 
                          types: filters.types.includes(type as any) 
                            ? filters.types.filter(t => t !== type)
                            : [...filters.types, type as any]
                        })}
                        className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${
                          filters.types.includes(type as any)
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                        } border`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">
                    Features
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['corner', 'park-facing', 'boulevard-facing', 'main-road'].map((feature) => (
                      <button
                        key={feature}
                        onClick={() => toggleFeature(feature)}
                        className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${
                          filters.features.includes(feature)
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                        } border`}
                      >
                        {feature.replace('-', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">
                    Size Range (Marla)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min="0"
                      max="50"
                      value={filters.sizeRange[1]}
                      onChange={(e) => setFilters({ sizeRange: [0, Number(e.target.value)] })}
                      className="flex-1 accent-emerald-500"
                    />
                    <span className="text-sm text-gray-600 w-16">0-{filters.sizeRange[1]}</span>
                  </div>
                </div>
                
                {hasActiveFilters && (
                  <button
                    onClick={resetFilters}
                    className="w-full py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <X className="w-4 h-4" />
                    Clear all filters
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
          <p className="text-sm text-gray-600">
            Showing <span className="font-semibold text-emerald-600">{filteredPlots.length}</span> of {society.plots.length} plots
          </p>
        </div>
      </motion.div>
    </div>
  );
}
