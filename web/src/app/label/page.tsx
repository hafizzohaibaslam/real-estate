'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/store/plotStore';

export default function LabelPage() {
  const router = useRouter();
  const { setLabelMode } = useStore();
  
  useEffect(() => {
    setLabelMode(true);
    router.replace('/?label=1');
  }, [setLabelMode, router]);
  
  return (
    <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-500">Enabling label mode...</p>
      </div>
    </div>
  );
}
