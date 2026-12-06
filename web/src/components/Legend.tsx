'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, STATUS_COLORS, STATUS_LABELS, PlotStatus } from '@/store/plotStore';
import { ChevronUp } from 'lucide-react';

export function Legend() {
  const { getStatusCounts } = useStore();
  const [isExpanded, setIsExpanded] = useState(true);
  
  const statusCounts = getStatusCounts();
  
  return (
    <div className="absolute bottom-6 left-4 z-10">
      <motion.div
        layout
        className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden"
      >
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-900"
        >
          <span>Legend</span>
          <div className="flex items-center gap-2">
            {!isExpanded && (
              <div className="flex -space-x-1">
                {(Object.keys(STATUS_COLORS) as PlotStatus[]).map((status) => (
                  <div
                    key={status}
                    className="w-3 h-3 rounded-full border-2 border-white"
                    style={{ backgroundColor: STATUS_COLORS[status] }}
                  />
                ))}
              </div>
            )}
            <ChevronUp className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? '' : 'rotate-180'}`} />
          </div>
        </button>
        
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-gray-100"
            >
              <div className="p-4 space-y-2.5">
                {(Object.keys(STATUS_COLORS) as PlotStatus[]).map((status) => (
                  <div key={status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[status] }}
                      />
                      <span className="text-sm text-gray-700">{STATUS_LABELS[status]}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-900">{statusCounts[status]}</span>
                  </div>
                ))}
                <div className="pt-2 mt-2 border-t border-gray-100">
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                    Demo status · For illustration only
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
