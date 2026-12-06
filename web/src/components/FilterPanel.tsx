'use client';

import { useState } from 'react';
import { useStore, PlotStatus, STATUS_COLORS } from '@/store/plotStore';
import { Search, Filter, ChevronDown, ChevronUp, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_OPTIONS: { value: PlotStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
  { value: 'unavailable', label: 'Unavailable' },
];

const TYPE_OPTIONS = [
  { value: 'residential', label: 'Residential' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'park', label: 'Park' },
];

const SIZE_OPTIONS = [
  { value: [0, 5], label: 'Up to 5 marla' },
  { value: [5, 10], label: '5-10 marla' },
  { value: [10, 20], label: '10-20 marla' },
  { value: [20, 100], label: '20+ marla' },
];

export function FilterPanel() {
  const { 
    searchQuery, 
    setSearchQuery, 
    statusFilter, 
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    getFilteredPlots,
    data,
  } = useStore();
  
  const [isExpanded, setIsExpanded] = useState(false);
  const filteredCount = getFilteredPlots().length;
  const totalCount = data?.features.length || 0;
  
  const toggleStatus = (status: PlotStatus) => {
    if (statusFilter.includes(status)) {
      setStatusFilter(statusFilter.filter(s => s !== status));
    } else {
      setStatusFilter([...statusFilter, status]);
    }
  };
  
  const toggleType = (type: string) => {
    if (typeFilter.includes(type)) {
      setTypeFilter(typeFilter.filter(t => t !== type));
    } else {
      setTypeFilter([...typeFilter, type]);
    }
  };
  
  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter([]);
    setTypeFilter([]);
  };
  
  const hasFilters = searchQuery || statusFilter.length > 0 || typeFilter.length > 0;
  
  return (
    <div className="absolute top-4 left-4 w-72">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="w-4 h-4 text-gray-500" />
            <h3 className="font-semibold text-gray-800">Search & Filter</h3>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="ml-auto text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plot number..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>
          
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full mt-3 flex items-center justify-between py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
          >
            <span>More filters</span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          
          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="pt-2 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">Status</p>
                    <div className="flex flex-wrap gap-2">
                      {STATUS_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          onClick={() => toggleStatus(option.value)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
                            statusFilter.includes(option.value)
                              ? 'bg-gray-900 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[option.value] }}
                          />
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">Type</p>
                    <div className="flex flex-wrap gap-2">
                      {TYPE_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          onClick={() => toggleType(option.value)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                            typeFilter.includes(option.value)
                              ? 'bg-gray-900 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
          <p className="text-xs text-gray-500">
            Showing <span className="font-semibold text-gray-700">{filteredCount}</span> of {totalCount} plots
          </p>
        </div>
      </div>
    </div>
  );
}
