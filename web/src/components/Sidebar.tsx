'use client';

import { useStore, STATUS_COLORS } from '@/store/plotStore';
import { X, MapPin, Ruler, Tag, CheckCircle, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function Sidebar() {
  const { selectedPlot, setSelectedPlot, isLabelMode, labeledPlots, setPlotLabel } = useStore();
  
  if (!selectedPlot) return null;
  
  const props = selectedPlot.properties;
  const statusColor = STATUS_COLORS[props.status] || '#6b7280';
  const userLabel = labeledPlots[props.id];
  const displayNumber = userLabel || props.display_number;
  
  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPlotLabel(props.id, e.target.value);
  };
  
  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 400, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 400, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="absolute top-4 right-16 w-80 bg-white rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="relative h-24 bg-gradient-to-br from-emerald-50 to-sky-50 flex items-center justify-center">
          <div 
            className="w-16 h-16 rounded-full flex items-center justify-center shadow-md"
            style={{ backgroundColor: `${statusColor}20`, border: `3px solid ${statusColor}` }}
          >
            <MapPin className="w-8 h-8" style={{ color: statusColor }} />
          </div>
          <button
            onClick={() => setSelectedPlot(null)}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-white/80 hover:bg-white shadow-sm transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        
        <div className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              {isLabelMode ? (
                <input
                  type="text"
                  value={userLabel || props.plot_no || ''}
                  onChange={handleLabelChange}
                  placeholder="Enter plot number"
                  className="text-2xl font-bold text-gray-900 bg-sky-50 border-2 border-sky-200 rounded-lg px-2 py-1 w-full focus:outline-none focus:border-sky-400"
                />
              ) : (
                <h2 className="text-2xl font-bold text-gray-900">{displayNumber}</h2>
              )}
              <p className="text-sm text-gray-500 mt-0.5">
                {props.type === 'park' ? 'Park / Green Area' : 'Residential Plot'}
              </p>
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-semibold text-white"
              style={{ backgroundColor: statusColor }}
            >
              {props.status_label}
            </span>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Ruler className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Approximate Size</p>
                <p className="font-semibold text-gray-900">{props.area_label}</p>
                <p className="text-xs text-gray-400">~{props.area_sqft.toLocaleString()} sq ft</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Tag className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <p className="font-semibold text-gray-900">{props.status_label}</p>
                <p className="text-xs text-amber-600">Demo status</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                {props.verified ? (
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                )}
              </div>
              <div>
                <p className="text-xs text-gray-500">Plot Number</p>
                <p className="font-semibold text-gray-900">
                  {props.verified ? 'Verified' : 'Unverified'}
                </p>
                {!props.verified && (
                  <p className="text-xs text-gray-400">
                    {isLabelMode ? 'Click to enter number' : 'Needs manual verification'}
                  </p>
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center">
              Sizes are approximate, computed from pixel scale.
              <br />
              Statuses are demo data for illustration.
            </p>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
