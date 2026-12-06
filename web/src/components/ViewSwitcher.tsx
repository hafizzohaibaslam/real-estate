'use client';

import { useState, useRef, useEffect } from 'react';
import { useStore, ViewMode } from '@/store/plotStore';
import { Map, Box, TreePine, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: typeof Map; description: string }[] = [
  { 
    value: 'masterplan', 
    label: 'Masterplan', 
    icon: Map,
    description: 'Original site plan with plot overlays'
  },
  { 
    value: '3d-model', 
    label: '3D Model', 
    icon: Box,
    description: 'Interactive 3D view of the site'
  },
  { 
    value: 'park-view', 
    label: 'Park View', 
    icon: TreePine,
    description: 'Illustrated park and surroundings'
  },
];

export function ViewSwitcher() {
  const { viewMode, setViewMode } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const currentView = VIEW_OPTIONS.find(v => v.value === viewMode) || VIEW_OPTIONS[0];
  const CurrentIcon = currentView.icon;
  
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const handleSelect = (mode: ViewMode) => {
    setViewMode(mode);
    setIsOpen(false);
  };
  
  return (
    <div 
      ref={dropdownRef}
      className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10"
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-white rounded-2xl shadow-xl overflow-hidden"
          >
            {VIEW_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isActive = option.value === viewMode;
              
              return (
                <button
                  key={option.value}
                  onClick={() => handleSelect(option.value)}
                  className={`w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors ${
                    isActive ? 'bg-emerald-50' : ''
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    isActive ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-600'
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className={`text-sm font-medium ${isActive ? 'text-emerald-700' : 'text-gray-900'}`}>
                      {option.label}
                    </p>
                    <p className="text-xs text-gray-500">{option.description}</p>
                  </div>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
      
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-5 py-3 bg-white rounded-full shadow-lg hover:shadow-xl transition-all"
      >
        <CurrentIcon className="w-5 h-5 text-emerald-600" />
        <span className="font-medium text-gray-800">{currentView.label}</span>
        <ChevronUp className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? '' : 'rotate-180'}`} />
      </button>
    </div>
  );
}
