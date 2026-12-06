'use client';

import { Box, Sparkles } from 'lucide-react';

export function Model3DView() {
  return (
    <div className="h-full w-full flex items-center justify-center bg-gradient-to-b from-sky-50 to-white">
      <div className="text-center max-w-md mx-auto px-8">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-sky-100 to-emerald-100 flex items-center justify-center">
          <Box className="w-10 h-10 text-sky-500" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-3">3D Model View</h2>
        <p className="text-gray-500 mb-6">
          An interactive 3D view with soft pastel plots, stylized trees, and status pins 
          is coming soon. This feature requires Three.js compatibility updates.
        </p>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-full text-sm">
          <Sparkles className="w-4 h-4" />
          Coming Soon
        </div>
      </div>
    </div>
  );
}
