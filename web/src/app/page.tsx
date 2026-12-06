'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useStore, PlotData } from '@/store/plotStore';
import { MasterplanView } from '@/components/MasterplanView';
import { Sidebar } from '@/components/Sidebar';
import { FilterPanel } from '@/components/FilterPanel';
import { Legend } from '@/components/Legend';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { LabelModeBar } from '@/components/LabelModeBar';
import { MobilePanels } from '@/components/MobilePanels';

const Model3DView = dynamic(
  () => import('@/components/Model3DView').then(m => ({ default: m.Model3DView })),
  { 
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-gradient-to-b from-sky-100 to-white">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading 3D view...</p>
        </div>
      </div>
    )
  }
);

const ParkView = dynamic(
  () => import('@/components/ParkView').then(m => ({ default: m.ParkView })),
  { 
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-gradient-to-b from-emerald-100 to-white">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading park view...</p>
        </div>
      </div>
    )
  }
);

export default function Home() {
  const { data, setData, viewMode, isLabelMode, setLabelMode, setSelectedPlot } = useStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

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
        
        if (params.get('demo') === '1' && json.features.length > 0) {
          const verifiedPlot = json.features.find(f => f.properties.verified && f.properties.type !== 'park');
          setSelectedPlot(verifiedPlot || json.features[50]);
        }
      })
      .catch(() => {
        setError('Failed to load plot data');
        setLoading(false);
      });
  }, [setData, setLabelMode, setSelectedPlot]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Loading masterplan...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <div className="text-center text-red-600">
          <p className="text-xl font-semibold">{error || 'No data available'}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-slate-100 font-sans">
      <div className="relative h-full w-full">
        {viewMode === 'masterplan' && <MasterplanView />}
        {viewMode === '3d-model' && <Model3DView />}
        {viewMode === 'park-view' && <ParkView />}
        
        {isMobile ? (
          <MobilePanels />
        ) : (
          <>
            <FilterPanel />
            <Legend />
            <Sidebar />
          </>
        )}
        
        <ViewSwitcher />
        
        {isLabelMode && !isMobile && <LabelModeBar />}
        
        <div className="absolute bottom-2 right-2 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-full text-[10px] text-gray-500 shadow-sm max-md:hidden">
          Demo · Not for distribution
        </div>
      </div>
    </main>
  );
}
