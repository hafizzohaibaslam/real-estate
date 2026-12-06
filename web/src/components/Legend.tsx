'use client';

import { useState } from 'react';
import { useStore, STATUS_COLORS } from '@/store/plotStore';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_INFO = [
  { key: 'available', label: 'Available', color: STATUS_COLORS.available },
  { key: 'reserved', label: 'Reserved', color: STATUS_COLORS.reserved },
  { key: 'sold', label: 'Sold', color: STATUS_COLORS.sold },
  { key: 'unavailable', label: 'Unavailable', color: STATUS_COLORS.unavailable },
  { key: 'park', label: 'Park', color: STATUS_COLORS.park },
];

export function Legend() {
  const { getStatusCounts } = useStore();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const counts = getStatusCounts();
  
  return (
    <div className="absolute bottom-20 left-4">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
        >
          <span className="text-sm font-semibold text-gray-800">Legend</span>
          {isCollapsed ? (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          )}
        </button>
        
        <AnimatePresence>
          {!isCollapsed && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 space-y-2">
                {STATUS_INFO.map((status) => (
                  <div key={status.key} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full ring-2 ring-white shadow-sm"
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
              
              <div className="px-4 py-2 bg-amber-50 border-t border-amber-100">
                <p className="text-xs text-amber-700 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                  Demo status · For illustration only
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
