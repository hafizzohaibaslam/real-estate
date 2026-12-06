'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { 
  Search, 
  Layers, 
  Box, 
  Square,
  Play, 
  Pause,
  Info,
  MapPin,
  TreeDeciduous,
  Building2,
  Eye,
  EyeOff
} from 'lucide-react';

const Map3D = dynamic(() => import('@/components/Map3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-black">
      <div className="text-white/60 text-lg">Loading map...</div>
    </div>
  ),
});

interface Stats {
  total_plots: number;
  total_parks: number;
  ocr_success: number;
  ocr_success_rate: number;
  high_confidence: number;
  needs_review: number;
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPlot, setSearchPlot] = useState('');
  const [is3D, setIs3D] = useState(true);
  const [isFlying, setIsFlying] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    setSearchPlot(searchQuery);
  }, [searchQuery]);

  const handleStatsUpdate = useCallback((newStats: Stats | null) => {
    setStats(newStats);
  }, []);

  const handleFlyComplete = useCallback(() => {
    setIsFlying(false);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-black">
      {/* Map */}
      <Map3D 
        onStatsUpdate={handleStatsUpdate}
        searchPlot={searchPlot}
        is3D={is3D}
        isFlying={isFlying}
        onFlyComplete={handleFlyComplete}
      />

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          {/* Logo / Title */}
          <div className="glass-panel px-5 py-3">
            <h1 className="text-lg font-semibold tracking-tight">
              Union Town
              <span className="text-white/40 font-normal ml-2">Block C</span>
            </h1>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <input
                type="text"
                placeholder="Search plot number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input w-full pl-11 pr-4"
              />
            </div>
          </form>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIs3D(!is3D)}
              className={`btn ${is3D ? 'btn-primary' : ''}`}
              title={is3D ? 'Switch to 2D' : 'Switch to 3D'}
            >
              {is3D ? <Box className="w-4 h-4" /> : <Square className="w-4 h-4" />}
              <span className="hidden sm:inline">{is3D ? '3D' : '2D'}</span>
            </button>

            <button
              onClick={() => setIsFlying(!isFlying)}
              className={`btn ${isFlying ? 'flying btn-primary' : ''}`}
              title={isFlying ? 'Stop fly-through' : 'Start fly-through'}
            >
              {isFlying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">Fly</span>
            </button>

            <button
              onClick={() => setShowInfo(!showInfo)}
              className={`btn ${showInfo ? 'btn-primary' : ''}`}
              title="Toggle info panel"
            >
              {showInfo ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="hidden sm:inline">Info</span>
            </button>
          </div>
        </div>
      </header>

      {/* Stats Panel */}
      {stats && showInfo && (
        <div className="absolute top-24 left-4 z-10 glass-panel p-5 w-72">
          <h2 className="text-sm font-medium text-white/60 mb-4 flex items-center gap-2">
            <Info className="w-4 h-4" />
            Block Statistics
          </h2>
          
          <div className="space-y-3">
            <div className="stat-card flex items-center gap-3">
              <Building2 className="w-5 h-5 text-amber-400" />
              <div>
                <div className="text-2xl font-semibold">{stats.total_plots}</div>
                <div className="text-xs text-white/50">Total Plots</div>
              </div>
            </div>

            <div className="stat-card flex items-center gap-3">
              <TreeDeciduous className="w-5 h-5 text-green-400" />
              <div>
                <div className="text-2xl font-semibold">{stats.total_parks}</div>
                <div className="text-xs text-white/50">Parks & Green Areas</div>
              </div>
            </div>

            <div className="stat-card flex items-center gap-3">
              <MapPin className="w-5 h-5 text-blue-400" />
              <div>
                <div className="text-2xl font-semibold">{stats.ocr_success}</div>
                <div className="text-xs text-white/50">
                  Identified ({stats.ocr_success_rate}%)
                </div>
              </div>
            </div>

            <div className="stat-card flex items-center gap-3">
              <Layers className="w-5 h-5 text-red-400" />
              <div>
                <div className="text-2xl font-semibold">{stats.needs_review}</div>
                <div className="text-xs text-white/50">Need Review</div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/5 text-xs text-white/40">
            <p>Coordinates are approximate. Areas computed from pixel scale.</p>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-10 glass-panel p-4">
        <div className="text-xs text-white/50 mb-2">Legend</div>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-amber-500" />
            <span>Residential</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-red-500" />
            <span>Commercial</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-500" />
            <span>Park</span>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="absolute bottom-4 right-4 z-10 glass-panel px-3 py-2 text-xs text-white/40 max-w-xs text-right">
        Private demo • Not for public distribution
      </div>
    </main>
  );
}
