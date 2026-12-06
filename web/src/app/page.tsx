'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useStore, Society } from '@/store/plotStore';
import { LandingPage } from '@/components/LandingPage';
import { SearchPanel } from '@/components/SearchPanel';
import { Sidebar } from '@/components/Sidebar';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { Legend } from '@/components/Legend';
import { ComparePanel } from '@/components/ComparePanel';

const MasterplanView = dynamic(() => import('@/components/MasterplanView').then(m => ({ default: m.MasterplanView })), { ssr: false });
const Model3DView = dynamic(() => import('@/components/Model3DView').then(m => ({ default: m.Model3DView })), { ssr: false });
const ParkView = dynamic(() => import('@/components/ParkView').then(m => ({ default: m.ParkView })), { ssr: false });
const WalkView = dynamic(() => import('@/components/WalkView').then(m => ({ default: m.WalkView })), { ssr: false });

export default function Home() {
  const { society, setSociety, viewMode, selectedPlot, comparePlots } = useStore();
  
  useEffect(() => {
    fetch('/data/society.json')
      .then(res => res.json())
      .then((data: Society) => {
        setSociety(data);
      })
      .catch(console.error);
  }, [setSociety]);
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plotId = params.get('plot');
    if (plotId && society) {
      const plot = society.plots.find(p => p.id === plotId || `plot-${p.number}` === plotId);
      if (plot) {
        useStore.getState().setSelectedPlot(plot);
        useStore.getState().setViewMode('masterplan');
      }
    }
  }, [society]);
  
  if (!society) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-sky-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Loading Sapphire Gardens...</p>
        </div>
      </div>
    );
  }
  
  if (viewMode === 'landing') {
    return <LandingPage />;
  }
  
  return (
    <div className="h-screen w-screen overflow-hidden bg-gray-50 relative">
      {viewMode === 'masterplan' && <MasterplanView />}
      {viewMode === '3d-model' && <Model3DView />}
      {viewMode === 'park-view' && <ParkView />}
      {viewMode === 'walk' && <WalkView />}
      
      <SearchPanel />
      <Legend />
      <ViewSwitcher />
      
      {selectedPlot && <Sidebar />}
      {comparePlots.length > 0 && <ComparePanel />}
      
      <div className="absolute bottom-2 right-2 text-xs text-gray-400 bg-white/80 px-2 py-1 rounded">
        Demo · Not for distribution
      </div>
    </div>
  );
}
