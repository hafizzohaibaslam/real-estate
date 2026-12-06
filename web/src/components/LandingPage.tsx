'use client';

import { motion } from 'framer-motion';
import { useStore, formatPrice, STATUS_COLORS, STATUS_LABELS } from '@/store/plotStore';
import { MapPin, Home, TreePine, Building2, GraduationCap, Heart, Car, Droplets, Shield, ChevronRight } from 'lucide-react';

export function LandingPage() {
  const { society, setViewMode, getStatusCounts } = useStore();
  
  if (!society) return null;
  
  const statusCounts = getStatusCounts();
  const totalValue = society.plots.reduce((sum, p) => sum + p.price, 0);
  const avgPrice = totalValue / society.plots.length;
  
  const amenityIcons: Record<string, React.ReactNode> = {
    mosque: <Building2 className="w-6 h-6" />,
    school: <GraduationCap className="w-6 h-6" />,
    hospital: <Heart className="w-6 h-6" />,
    sports: <Car className="w-6 h-6" />,
    community: <Home className="w-6 h-6" />,
    gate: <Shield className="w-6 h-6" />,
  };
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sky-50">
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
              <Home className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-900">{society.name}</h1>
              <p className="text-xs text-gray-500">{society.location.city}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-sm font-medium">
              <Shield className="w-4 h-4" />
              {society.approvalBadge}
            </span>
            <button
              onClick={() => setViewMode('masterplan')}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-colors shadow-lg shadow-emerald-200"
            >
              Explore Map
            </button>
          </div>
        </div>
      </header>
      
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-20 left-10 w-72 h-72 bg-emerald-200 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-sky-200 rounded-full blur-3xl" />
        </div>
        
        <div className="relative max-w-7xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <span className="inline-block px-4 py-2 bg-emerald-100 text-emerald-700 rounded-full text-sm font-medium mb-6">
              ✨ Demo Society
            </span>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-gray-900 mb-6">
              {society.name}
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 mb-4">{society.tagline}</p>
            <p className="text-gray-500 flex items-center justify-center gap-2 mb-10">
              <MapPin className="w-5 h-5" />
              {society.location.description}
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode('masterplan')}
                className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-semibold text-lg transition-colors shadow-xl shadow-emerald-200 flex items-center gap-2"
              >
                View Masterplan
                <ChevronRight className="w-5 h-5" />
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setViewMode('3d-model')}
                className="px-8 py-4 bg-white hover:bg-gray-50 text-gray-900 rounded-2xl font-semibold text-lg transition-colors shadow-lg border border-gray-200 flex items-center gap-2"
              >
                Explore in 3D
                <ChevronRight className="w-5 h-5" />
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>
      
      <section className="py-16 bg-white/50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: 'Total Plots', value: society.stats.totalPlots.toLocaleString(), icon: <Home className="w-6 h-6" /> },
              { label: 'Total Area', value: society.stats.totalArea, icon: <MapPin className="w-6 h-6" /> },
              { label: 'Blocks', value: society.stats.blocks.toString(), icon: <Building2 className="w-6 h-6" /> },
              { label: 'Parks', value: society.stats.parks.toString(), icon: <TreePine className="w-6 h-6" /> },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                className="bg-white rounded-2xl p-6 shadow-lg shadow-gray-100 border border-gray-100"
              >
                <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-600 mb-4">
                  {stat.icon}
                </div>
                <p className="text-3xl font-bold text-gray-900 mb-1">{stat.value}</p>
                <p className="text-gray-500">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">Inventory Status</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {(Object.entries(statusCounts) as [keyof typeof statusCounts, number][]).map(([status, count]) => (
              <div
                key={status}
                className="bg-white rounded-xl p-5 shadow-md border border-gray-100 text-center"
              >
                <div
                  className="w-4 h-4 rounded-full mx-auto mb-3"
                  style={{ backgroundColor: STATUS_COLORS[status] }}
                />
                <p className="text-2xl font-bold text-gray-900">{count}</p>
                <p className="text-sm text-gray-500">{STATUS_LABELS[status]}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-400 mt-4">Demo status · For illustration only</p>
        </div>
      </section>
      
      <section className="py-16 bg-gradient-to-br from-emerald-50 to-teal-50">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-4">World-Class Amenities</h2>
          <p className="text-gray-600 text-center mb-12 max-w-2xl mx-auto">
            Everything you need for a comfortable lifestyle, right at your doorstep.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {society.amenities.map((amenity) => (
              <motion.div
                key={amenity.id}
                whileHover={{ y: -4 }}
                className="bg-white rounded-2xl p-5 text-center shadow-md hover:shadow-lg transition-shadow"
              >
                <div className="w-14 h-14 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-600 mx-auto mb-3">
                  {amenityIcons[amenity.type] || <Building2 className="w-6 h-6" />}
                </div>
                <p className="font-medium text-gray-900 text-sm">{amenity.name}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-4">Flexible Payment Plans</h2>
          <p className="text-gray-600 text-center mb-12 max-w-2xl mx-auto">
            Own your dream plot with easy installment options.
          </p>
          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[
              { title: '18-Month Plan', down: '15%', installments: '18', frequency: 'Monthly', highlight: false },
              { title: '36-Month Plan', down: '25%', installments: '36', frequency: 'Monthly', highlight: true },
              { title: '48-Month Plan', down: '30%', installments: '16', frequency: 'Quarterly', highlight: false },
            ].map((plan) => (
              <motion.div
                key={plan.title}
                whileHover={{ scale: 1.02 }}
                className={`rounded-2xl p-6 ${
                  plan.highlight
                    ? 'bg-emerald-600 text-white shadow-xl shadow-emerald-200'
                    : 'bg-white text-gray-900 shadow-lg border border-gray-100'
                }`}
              >
                <h3 className="text-xl font-bold mb-4">{plan.title}</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className={plan.highlight ? 'text-emerald-100' : 'text-gray-500'}>Down Payment</span>
                    <span className="font-semibold">{plan.down}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={plan.highlight ? 'text-emerald-100' : 'text-gray-500'}>Installments</span>
                    <span className="font-semibold">{plan.installments}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={plan.highlight ? 'text-emerald-100' : 'text-gray-500'}>Frequency</span>
                    <span className="font-semibold">{plan.frequency}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-400 mt-6">Demo payment plans · For illustration only</p>
        </div>
      </section>
      
      <section className="py-20 bg-emerald-600">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Ready to Find Your Perfect Plot?
          </h2>
          <p className="text-emerald-100 text-lg mb-8 max-w-2xl mx-auto">
            Explore our interactive map, compare plots side by side, and find the perfect location for your future home.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => setViewMode('masterplan')}
              className="px-8 py-4 bg-white text-emerald-700 rounded-2xl font-semibold text-lg hover:bg-emerald-50 transition-colors shadow-xl"
            >
              Explore Masterplan
            </button>
            <button
              onClick={() => setViewMode('walk')}
              className="px-8 py-4 bg-emerald-700 text-white rounded-2xl font-semibold text-lg hover:bg-emerald-800 transition-colors border border-emerald-500"
            >
              Take a Virtual Walk
            </button>
          </div>
        </div>
      </section>
      
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
                <Home className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold">{society.name}</p>
                <p className="text-sm text-gray-400">{society.location.city}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-sm text-gray-400">
              <span>Demo Application</span>
              <span>•</span>
              <span>Fictional Data</span>
              <span>•</span>
              <span>Not for Real Transactions</span>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-800 text-center text-sm text-gray-500">
            This is a demo application with synthetic data. Any resemblance to real housing societies is coincidental.
          </div>
        </div>
      </footer>
    </div>
  );
}
