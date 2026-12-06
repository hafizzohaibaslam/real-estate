'use client';

import { motion } from 'framer-motion';
import { useStore, STATUS_COLORS, STATUS_LABELS, formatPrice, formatArea } from '@/store/plotStore';
import { X, Scale, ChevronDown } from 'lucide-react';
import { useState } from 'react';

export function ComparePanel() {
  const { comparePlots, removeFromCompare, clearCompare, setSelectedPlot } = useStore();
  const [isExpanded, setIsExpanded] = useState(true);
  
  if (comparePlots.length === 0) return null;
  
  const rows = [
    { label: 'Size', render: (p: typeof comparePlots[0]) => formatArea(p.marla) },
    { label: 'Price', render: (p: typeof comparePlots[0]) => formatPrice(p.price) },
    { label: 'Per Marla', render: (p: typeof comparePlots[0]) => formatPrice(p.pricePerMarla) },
    { label: 'Dimensions', render: (p: typeof comparePlots[0]) => `${p.dimensions.width}×${p.dimensions.depth} ft` },
    { label: 'Facing', render: (p: typeof comparePlots[0]) => p.facing === 'N' ? 'North' : p.facing === 'S' ? 'South' : p.facing === 'E' ? 'East' : 'West' },
    { label: 'Type', render: (p: typeof comparePlots[0]) => p.type },
    { label: 'Block', render: (p: typeof comparePlots[0]) => p.block },
    { label: 'Street', render: (p: typeof comparePlots[0]) => p.street },
    { label: 'Features', render: (p: typeof comparePlots[0]) => p.features.join(', ') || '-' },
  ];
  
  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-[600px] bg-white rounded-2xl shadow-2xl border border-gray-100 z-30 overflow-hidden"
    >
      <div className="flex items-center justify-between p-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-blue-600" />
          <span className="font-medium text-gray-900">Compare Plots ({comparePlots.length}/3)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={clearCompare}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      </div>
      
      {isExpanded && (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide w-28">
                  Property
                </th>
                {comparePlots.map((plot) => (
                  <th key={plot.id} className="p-3 text-left min-w-[140px]">
                    <div className="flex items-center justify-between">
                      <div>
                        <button
                          onClick={() => setSelectedPlot(plot)}
                          className="font-semibold text-gray-900 hover:text-emerald-600"
                        >
                          Plot {plot.number}
                        </button>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[plot.status] }}
                          />
                          <span className="text-xs text-gray-500">{STATUS_LABELS[plot.status]}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => removeFromCompare(plot.id)}
                        className="p-1 hover:bg-gray-100 rounded"
                      >
                        <X className="w-3.5 h-3.5 text-gray-400" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-gray-50 last:border-0">
                  <td className="p-3 text-sm text-gray-500">{row.label}</td>
                  {comparePlots.map((plot) => (
                    <td key={plot.id} className="p-3 text-sm text-gray-900 font-medium capitalize">
                      {row.render(plot)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  );
}
