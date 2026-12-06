'use client';

import { useState } from 'react';
import { useStore } from '@/store/plotStore';
import { Tag, Download, Upload, X } from 'lucide-react';

export function LabelModeBar() {
  const { labeledPlots, exportLabels, importLabels, setLabelMode } = useStore();
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  
  const labelCount = Object.keys(labeledPlots).length;
  
  const handleExport = () => {
    const json = exportLabels();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plot-labels.json';
    a.click();
    URL.revokeObjectURL(url);
  };
  
  const handleImport = () => {
    if (importText.trim()) {
      importLabels(importText);
      setShowImport(false);
      setImportText('');
    }
  };
  
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl shadow-lg px-4 py-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-800">Label Mode</span>
            <span className="text-xs text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
              {labelCount} labeled
            </span>
          </div>
          
          <div className="h-4 w-px bg-amber-300" />
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-100 transition-colors shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            
            <button
              onClick={() => setShowImport(!showImport)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-lg text-xs font-medium text-amber-700 hover:bg-amber-100 transition-colors shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            
            <button
              onClick={() => setLabelMode(false)}
              className="p-1.5 hover:bg-amber-100 rounded-lg transition-colors"
              title="Exit label mode"
            >
              <X className="w-4 h-4 text-amber-600" />
            </button>
          </div>
        </div>
        
        {showImport && (
          <div className="mt-3 pt-3 border-t border-amber-200">
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Paste JSON: {"1": "101", "2": "102", ...}'
              className="w-full h-20 px-3 py-2 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 resize-none"
            />
            <div className="flex justify-end gap-2 mt-2">
              <button
                onClick={() => setShowImport(false)}
                className="px-3 py-1.5 text-xs text-amber-600 hover:bg-amber-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                className="px-3 py-1.5 text-xs bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors"
              >
                Import
              </button>
            </div>
          </div>
        )}
        
        <p className="text-xs text-amber-600 mt-2">
          Click a plot and type its number. Labels save to localStorage automatically.
        </p>
      </div>
    </div>
  );
}
