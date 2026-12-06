'use client';

import { useState } from 'react';
import { useStore, STATUS_COLORS } from '@/store/plotStore';
import { Search, ChevronUp, ChevronDown, X, MapPin, Ruler, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_INFO = [
  { key: 'available', label: 'Available', color: STATUS_COLORS.available },
  { key: 'reserved', label: 'Reserved', color: STATUS_COLORS.reserved },
  { key: 'sold', label: 'Sold', color: STATUS_COLORS.sold },
  { key: 'unavailable', label: 'Unavailable', color: STATUS_COLORS.unavailable },
  { key: 'park', label: 'Park', color: STATUS_COLORS.park },
];

export function MobilePanels() {
  const [isOpen, setIsOpen] = useState(false);
  const { 
    selectedPlot, 
    setSelectedPlot,
    searchQuery, 
    setSearchQuery, 
    getFilteredPlots,
    getStatusCounts,
    data,
  } = useStore();
  
  const counts = getStatusCounts();
  const filteredCount = getFilteredPlots().length;
  const totalCount = data?.features.length || 0;
  
  if (selectedPlot) {
    const props = selectedPlot.properties;
    const statusColor = STATUS_COLORS[props.status] || '#6b7280';
    
    return (
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        className="absolute bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl z-30"
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ backgroundColor: `${statusColor}20`, border: `2px solid ${statusColor}` }}
              >
                <MapPin className="w-5 h-5" style={{ color: statusColor }} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">
                  {props.verified ? `Plot ${props.plot_no}` : 'Number not verified'}
                </h3>
                <p className="text-xs text-gray-500">
                  {props.type === 'park' ? 'Park' : 'Residential'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSelectedPlot(null)}
              className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"
            >
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
          
          <div className="flex gap-3">
            <div className="flex-1 p-3 bg-gray-50 rounded-xl">
              <div className="flex items-center gap-2 mb-1">
                <Ruler className="w-4 h-4 text-gray-500" />
                <span className="text-xs text-gray-500">Size</span>
              </div>
              <p className="font-semibold text-gray-900">~{props.area_marla.toFixed(1)} marla</p>
              <p className="text-xs text-gray-400">~{props.area_sqft.toLocaleString()} sq ft</p>
            </div>
            
            <div className="flex-1 p-3 bg-gray-50 rounded-xl">
              <div className="flex items-center gap-2 mb-1">
                <Tag className="w-4 h-4 text-gray-500" />
                <span className="text-xs text-gray-500">Status</span>
              </div>
              <p className="font-semibold text-gray-900">{props.status_label}</p>
              <p className="text-xs text-amber-600">Demo status</p>
            </div>
          </div>
          
          <p className="text-xs text-gray-400 text-center mt-3">
            Sizes approximate · Statuses for demo only
          </p>
        </div>
      </motion.div>
    );
  }
  
  return (
    <>
      <div className="absolute top-3 left-3 right-3 z-20">
        <div className="bg-white rounded-xl shadow-lg p-2 flex items-center gap-2">
          <Search className="w-4 h-4 text-gray-400 ml-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search plot number..."
            className="flex-1 py-2 text-sm bg-transparent focus:outline-none"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="p-1 rounded-full hover:bg-gray-100"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 text-center mt-1">
          {filteredCount} of {totalCount} plots
        </p>
      </div>
      
      <div className="absolute bottom-14 left-3 right-3 z-20">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full bg-white rounded-xl shadow-lg p-3 flex items-center justify-between"
        >
          <span className="text-sm font-medium text-gray-700">Legend</span>
          <div className="flex items-center gap-3">
            <div className="flex -space-x-1">
              {STATUS_INFO.slice(0, 4).map((s) => (
                <div
                  key={s.key}
                  className="w-4 h-4 rounded-full border-2 border-white"
                  style={{ backgroundColor: s.color }}
                />
              ))}
            </div>
            {isOpen ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronUp className="w-4 h-4 text-gray-500" />}
          </div>
        </button>
        
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-white rounded-xl shadow-lg mt-2"
            >
              <div className="p-3 space-y-2">
                {STATUS_INFO.map((status) => (
                  <div key={status.key} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: status.color }}
                      />
                      <span className="text-sm text-gray-600">{status.label}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-900 bg-gray-100 px-2 py-0.5 rounded-full">
                      {counts[status.key] || 0}
                    </span>
                  </div>
                ))}
              </div>
              <div className="px-3 py-2 bg-amber-50 border-t border-amber-100">
                <p className="text-xs text-amber-700">Demo status · For illustration only</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
