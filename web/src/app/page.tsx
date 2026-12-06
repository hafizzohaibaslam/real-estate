'use client';

import { useEffect, useState } from 'react';
import { useStore, PlotData } from '@/store/plotStore';
import { MasterplanView } from '@/components/MasterplanView';
import { Model3DView } from '@/components/Model3DView';
import { ParkView } from '@/components/ParkView';
import { Sidebar } from '@/components/Sidebar';
import { FilterPanel } from '@/components/FilterPanel';
import { Legend } from '@/components/Legend';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { LabelModeBar } from '@/components/LabelModeBar';

export default function Home() {
  const { data, setData, viewMode, isLabelMode, setLabelMode, setSelectedPlot } = useStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('label') === '1') {
      setLabelMode(true);
    }
    
    const savedLabels = localStorage.getItem('plotLabels');
    if (savedLabels) {
      try {
        useStore.getState().importLabels(savedLabels);
      } catch (e) {}
    }
    
    fetch('/data/plots.json')
      .then((res) => res.json())
      .then((json: PlotData) => {
        setData(json);
        setLoading(false);
        
        // Auto-select a plot for demo if ?demo=1
        if (params.get('demo') === '1' && json.features.length > 0) {
          const verifiedPlot = json.features.find(f => f.properties.verified && f.properties.type !== 'park');
          setSelectedPlot(verifiedPlot || json.features[50]);
        }
      })
      .catch((err) => {
        setError('Failed to load plot data');
        setLoading(false);
      });
  }, [setData, setLabelMode, setSelectedPlot]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Loading masterplan...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
        <div className="text-center text-red-600">
          <p className="text-xl font-semibold">{error || 'No data available'}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-gray-100 font-sans">
      <div className="relative h-full w-full">
        {viewMode === 'masterplan' && <MasterplanView />}
        {viewMode === '3d-model' && <Model3DView />}
        {viewMode === 'park-view' && <ParkView />}
        
        <FilterPanel />
        <Legend />
        <Sidebar />
        <ViewSwitcher />
        
        {isLabelMode && <LabelModeBar />}
        
        <div className="absolute bottom-2 right-2 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-full text-xs text-gray-500 shadow-sm">
          Demo · Not for public distribution
        </div>
      </div>
    </main>
  );
}
