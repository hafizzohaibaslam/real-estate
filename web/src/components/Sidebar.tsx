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
  
  const plotNumberDisplay = props.verified 
    ? (userLabel || props.plot_no || `Plot ${props.id}`)
    : 'Number not yet verified';
  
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
        className="absolute top-4 right-16 w-80 bg-white rounded-2xl shadow-xl overflow-hidden z-20"
      >
        <div className="relative h-20 bg-gradient-to-br from-emerald-50 to-sky-50 flex items-center justify-center">
          <div 
            className="w-14 h-14 rounded-full flex items-center justify-center shadow-md"
            style={{ backgroundColor: `${statusColor}15`, border: `2px solid ${statusColor}` }}
          >
            <MapPin className="w-7 h-7" style={{ color: statusColor }} />
          </div>
          <button
            onClick={() => setSelectedPlot(null)}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-white/80 hover:bg-white shadow-sm transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        
        <div className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              {isLabelMode ? (
                <input
                  type="text"
                  value={userLabel || props.plot_no || ''}
                  onChange={handleLabelChange}
                  placeholder="Enter plot number"
                  className="text-xl font-bold text-gray-900 bg-sky-50 border-2 border-sky-200 rounded-lg px-2 py-1 w-full focus:outline-none focus:border-sky-400"
                />
              ) : (
                <h2 className="text-xl font-bold text-gray-900 truncate">
                  {props.verified ? `Plot ${props.plot_no}` : plotNumberDisplay}
                </h2>
              )}
              <p className="text-sm text-gray-500 mt-0.5">
                {props.type === 'park' ? 'Park / Green Area' : 'Residential Plot'}
              </p>
            </div>
            <span
              className="ml-2 px-2.5 py-1 rounded-full text-xs font-semibold text-white flex-shrink-0"
              style={{ backgroundColor: statusColor }}
            >
              {props.status_label}
            </span>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Ruler className="w-4 h-4 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Approximate Size</p>
                <p className="font-semibold text-gray-900">
                  ~{props.area_marla.toFixed(1)} marla
                </p>
                <p className="text-xs text-gray-400">
                  ~{props.area_sqft.toLocaleString()} sq ft
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Tag className="w-4 h-4 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <p className="font-semibold text-gray-900">{props.status_label}</p>
                <p className="text-xs text-amber-600">Demo status</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-sm">
                {props.verified ? (
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <div>
                <p className="text-xs text-gray-500">Plot Number</p>
                <p className="font-semibold text-gray-900">
                  {props.verified ? `#${props.plot_no}` : 'Not yet verified'}
                </p>
                {!props.verified && isLabelMode && (
                  <p className="text-xs text-sky-600">Click above to enter number</p>
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center leading-relaxed">
              Sizes approximate, based on 40ft road width calibration.
              <br />
              Statuses are demo data for illustration.
            </p>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
