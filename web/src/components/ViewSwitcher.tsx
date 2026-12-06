'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, ViewMode } from '@/store/plotStore';
import { Map, Box, TreePine, Footprints, ChevronUp, Home } from 'lucide-react';

const VIEW_OPTIONS: { mode: ViewMode; label: string; icon: React.ReactNode }[] = [
  { mode: 'landing', label: 'Home', icon: <Home className="w-4 h-4" /> },
  { mode: 'masterplan', label: 'Masterplan', icon: <Map className="w-4 h-4" /> },
  { mode: '3d-model', label: '3D Model', icon: <Box className="w-4 h-4" /> },
  { mode: 'park-view', label: 'Park View', icon: <TreePine className="w-4 h-4" /> },
  { mode: 'walk', label: 'Walk Mode', icon: <Footprints className="w-4 h-4" /> },
];

export function ViewSwitcher() {
  const { viewMode, setViewMode } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  
  const currentView = VIEW_OPTIONS.find(v => v.mode === viewMode) || VIEW_OPTIONS[1];
  
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20">
      <div className="relative">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden"
            >
              {VIEW_OPTIONS.map((option) => (
                <button
                  key={option.mode}
                  onClick={() => {
                    setViewMode(option.mode);
                    setIsOpen(false);
                  }}
                  className={`flex items-center gap-3 w-full px-5 py-3 text-sm transition-colors whitespace-nowrap ${
                    viewMode === option.mode
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {option.icon}
                  {option.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-3 px-5 py-3 bg-white rounded-2xl shadow-xl border border-gray-100 text-gray-900 font-medium"
        >
          {currentView.icon}
          {currentView.label}
          <ChevronUp className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? '' : 'rotate-180'}`} />
        </motion.button>
      </div>
    </div>
  );
}
