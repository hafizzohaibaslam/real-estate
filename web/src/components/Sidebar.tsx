'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useStore, STATUS_COLORS, STATUS_LABELS, formatPrice, formatArea } from '@/store/plotStore';
import { 
  X, Heart, Share2, Scale, MapPin, Ruler, Compass, Tag, 
  Calculator, Building2, TreePine, ChevronDown, ExternalLink 
} from 'lucide-react';

export function Sidebar() {
  const { 
    selectedPlot, setSelectedPlot, society, 
    addToCompare, comparePlots, toggleShortlist, isShortlisted 
  } = useStore();
  const [showCalculator, setShowCalculator] = useState(false);
  const [customDown, setCustomDown] = useState<number | null>(null);
  
  if (!selectedPlot || !society) return null;
  
  const isInCompare = comparePlots.some(p => p.id === selectedPlot.id);
  const shortlisted = isShortlisted(selectedPlot.id);
  
  const { paymentPlan } = selectedPlot;
  const downPercent = customDown ?? paymentPlan.downPaymentPercent;
  const downPayment = selectedPlot.price * (downPercent / 100);
  const remaining = selectedPlot.price - downPayment;
  const numInstallments = paymentPlan.frequency === 'quarterly' 
    ? Math.ceil(paymentPlan.months / 3) 
    : paymentPlan.months;
  const installment = remaining / numInstallments;
  
  const nearbyAmenities = useMemo(() => {
    return society.amenities.map(a => ({
      ...a,
      distance: Math.hypot(
        a.centroid.x - selectedPlot.centroid.x,
        a.centroid.y - selectedPlot.centroid.y
      ),
    })).sort((a, b) => a.distance - b.distance).slice(0, 4);
  }, [society.amenities, selectedPlot]);
  
  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}?plot=${selectedPlot.id}`;
  const shareText = `Check out Plot ${selectedPlot.number} in ${society.name}! ${formatArea(selectedPlot.marla)} - ${formatPrice(selectedPlot.price)}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`;
  
  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      className="absolute top-4 right-4 bottom-24 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-30 flex flex-col"
    >
      <div className="p-5 border-b border-gray-100 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className="px-2.5 py-1 rounded-full text-xs font-medium text-white"
                style={{ backgroundColor: STATUS_COLORS[selectedPlot.status] }}
              >
                {STATUS_LABELS[selectedPlot.status]}
              </span>
              <span className="text-xs text-gray-400">Demo</span>
            </div>
            <h2 className="text-xl font-bold text-gray-900">Plot {selectedPlot.number}</h2>
            <p className="text-sm text-gray-500">
              Block {selectedPlot.block} · {selectedPlot.street}
            </p>
          </div>
          <button
            onClick={() => setSelectedPlot(null)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        <div className="p-5 border-b border-gray-100">
          <div className="text-3xl font-bold text-emerald-600 mb-1">
            {formatPrice(selectedPlot.price)}
          </div>
          <p className="text-sm text-gray-500">
            {formatPrice(selectedPlot.pricePerMarla)} per marla
          </p>
        </div>
        
        <div className="p-5 border-b border-gray-100 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                <Ruler className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Size</p>
                <p className="font-semibold text-gray-900">{formatArea(selectedPlot.marla)}</p>
                <p className="text-xs text-gray-400">{selectedPlot.sqft.toLocaleString()} sq ft</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Building2 className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Dimensions</p>
                <p className="font-semibold text-gray-900">
                  {selectedPlot.dimensions.width}×{selectedPlot.dimensions.depth} ft
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                <Compass className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Facing</p>
                <p className="font-semibold text-gray-900">
                  {selectedPlot.facing === 'N' ? 'North' : 
                   selectedPlot.facing === 'S' ? 'South' :
                   selectedPlot.facing === 'E' ? 'East' : 'West'}
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
                <Tag className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Type</p>
                <p className="font-semibold text-gray-900 capitalize">{selectedPlot.type}</p>
              </div>
            </div>
          </div>
          
          {selectedPlot.features.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {selectedPlot.features.map((feature) => (
                <span
                  key={feature}
                  className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs capitalize"
                >
                  {feature.replace('-', ' ')}
                </span>
              ))}
            </div>
          )}
        </div>
        
        <div className="p-5 border-b border-gray-100">
          <button
            onClick={() => setShowCalculator(!showCalculator)}
            className="w-full flex items-center justify-between py-2"
          >
            <span className="flex items-center gap-2 font-medium text-gray-900">
              <Calculator className="w-5 h-5 text-emerald-600" />
              Payment Calculator
            </span>
            <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showCalculator ? 'rotate-180' : ''}`} />
          </button>
          
          {showCalculator && (
            <div className="mt-4 space-y-4">
              <div>
                <label className="text-sm text-gray-500 block mb-2">
                  Down Payment: {downPercent}%
                </label>
                <input
                  type="range"
                  min="10"
                  max="50"
                  value={downPercent}
                  onChange={(e) => setCustomDown(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>10%</span>
                  <span>50%</span>
                </div>
              </div>
              
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Down Payment ({downPercent}%)</span>
                  <span className="font-semibold text-gray-900">{formatPrice(downPayment)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{numInstallments} {paymentPlan.frequency} installments</span>
                  <span className="font-semibold text-gray-900">{formatPrice(installment)}</span>
                </div>
                <div className="pt-2 border-t border-gray-200 flex justify-between">
                  <span className="text-gray-900 font-medium">Total</span>
                  <span className="font-bold text-emerald-600">{formatPrice(selectedPlot.price)}</span>
                </div>
              </div>
              
              <p className="text-xs text-gray-400">
                * Demo calculation · Actual terms may vary
              </p>
            </div>
          )}
        </div>
        
        <div className="p-5">
          <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-600" />
            Nearby Amenities
          </h3>
          <div className="space-y-3">
            {nearbyAmenities.map((amenity) => (
              <div key={amenity.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>{amenity.icon}</span>
                  <span className="text-sm text-gray-700">{amenity.name}</span>
                </div>
                <span className="text-xs text-gray-400">
                  ~{Math.round(amenity.distance)} ft
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      <div className="p-4 border-t border-gray-100 bg-gray-50 flex-shrink-0">
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => toggleShortlist(selectedPlot.id)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              shortlisted
                ? 'bg-red-100 text-red-600 hover:bg-red-200'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Heart className={`w-4 h-4 ${shortlisted ? 'fill-current' : ''}`} />
            {shortlisted ? 'Saved' : 'Save'}
          </button>
          
          <button
            onClick={() => !isInCompare && comparePlots.length < 3 && addToCompare(selectedPlot)}
            disabled={isInCompare || comparePlots.length >= 3}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              isInCompare
                ? 'bg-blue-100 text-blue-600'
                : comparePlots.length >= 3
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Scale className="w-4 h-4" />
            {isInCompare ? 'Comparing' : 'Compare'}
          </button>
          
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Share
          </a>
        </div>
        
        <button className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2">
          <ExternalLink className="w-4 h-4" />
          Enquire Now
        </button>
      </div>
    </motion.div>
  );
}
