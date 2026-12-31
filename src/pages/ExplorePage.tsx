import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, Navigation } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { VehicleCard } from '../components/VehicleCard.tsx';
import type { AppPage, VehicleRecord } from '../types.ts';
import type { TranslationKey } from '../lib/i18n.ts';

interface ExplorePageProps {
  initialQuery?: string;
  initialManufacturer?: string;
  initialBodyType?: string;
  initialCondition?: string;
  currency: string;
  wishlistIds: number[];
  compareList: VehicleRecord[];
  onToggleSave: (id: number) => void;
  onToggleCompare: (v: VehicleRecord) => void;
  onNavigate: (page: AppPage) => void;
  t: (k: TranslationKey) => string;
}

interface FilterOptions {
  manufacturers: string[];
  bodyTypes: string[];
  fuelTypes: string[];
  transmissions: string[];
  cities: string[];
  dealers: Array<{ id: number; companyName: string }>;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  initialQuery = '',
  initialManufacturer = '',
  initialBodyType = '',
  initialCondition = '',
  currency,
  wishlistIds,
  compareList,
  onToggleSave,
  onToggleCompare,
  onNavigate,
  t,
}) => {
  const [q, setQ] = useState(initialQuery);
  const [manufacturer, setManufacturer] = useState(initialManufacturer);
  const [bodyType, setBodyType] = useState(initialBodyType);
  const [fuelType, setFuelType] = useState('');
  const [transmission, setTransmission] = useState('');
  const [condition, setCondition] = useState(initialCondition);
  const [city, setCity] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [seats, setSeats] = useState('');
  const [maxPriceLakhs, setMaxPriceLakhs] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState('sponsored');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const [filters, setFilters] = useState<FilterOptions>({
    manufacturers: [],
    bodyTypes: [],
    fuelTypes: [],
    transmissions: [],
    cities: [],
    dealers: [],
  });
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<FilterOptions>('/api/vehicles/filters')
      .then(setFilters)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (manufacturer) params.set('manufacturer', manufacturer);
    if (bodyType) params.set('bodyType', bodyType);
    if (fuelType) params.set('fuelType', fuelType);
    if (transmission) params.set('transmission', transmission);
    if (condition) params.set('condition', condition);
    if (city) params.set('city', city);
    if (dealerId) params.set('dealerId', dealerId);
    if (seats) params.set('seats', seats);
    if (maxPriceLakhs) params.set('maxPrice', String(Number(maxPriceLakhs) * 100000));
    if (availableOnly) params.set('availableOnly', 'true');
    params.set('sort', sort);
    if (coords) {
      params.set('lat', String(coords.lat));
      params.set('lng', String(coords.lng));
    }

    setLoading(true);
    setError('');
    apiRequest<{ vehicles: VehicleRecord[] }>(`/api/vehicles?${params.toString()}`)
      .then((res) => setVehicles(res.vehicles))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [q, manufacturer, bodyType, fuelType, transmission, condition, city, dealerId, seats, maxPriceLakhs, availableOnly, sort, coords]);

  const resetAll = () => {
    setQ('');
    setManufacturer('');
    setBodyType('');
    setFuelType('');
    setTransmission('');
    setCondition('');
    setCity('');
    setDealerId('');
    setSeats('');
    setMaxPriceLakhs('');
    setAvailableOnly(false);
    setSort('sponsored');
  };

  const requestLocationSort = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSort('distance');
      },
      () => {},
    );
  };

  const labels = {
    sponsored: t('common.sponsored'),
    verifiedDealer: t('common.verifiedDealer'),
    inStock: t('common.inStock'),
    units: t('common.units'),
    exShowroom: t('common.exShowroom'),
    compare: t('common.compare'),
    save: t('common.save'),
    saved: t('common.saved'),
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#0d1520]">
            Explore Vehicles
          </h1>
          <p className="text-sm text-[#526072] mt-1">
            {vehicles.length} listings shown · Sponsored items are clearly marked and never hide organic results.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#e2e6ec] rounded-lg"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
          <button
            type="button"
            onClick={requestLocationSort}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#e2e6ec] rounded-lg hover:bg-[#f7f8fa] whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5 text-[#1e5eff]" />
            Near Me
          </button>
          <select
            aria-label="Sort vehicles"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="bg-white border border-[#e2e6ec] rounded-lg px-3 py-2 text-xs font-medium text-[#0d1520]"
          >
            <option value="sponsored">Featured & Sponsored</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="popular">Most Popular</option>
            <option value="newest">Newest Listings</option>
            <option value="distance" disabled={!coords}>
              Nearest Distance
            </option>
          </select>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mb-6 flex items-center gap-2 bg-white border border-[#e2e6ec] rounded-xl px-4 py-2.5">
        <Search className="w-4 h-4 text-[#526072] shrink-0" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by brand, model, variant, body style, or city..."
          className="w-full text-sm text-[#0d1520] placeholder:text-[#7b8794] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filters Panel */}
        <aside className={`${showFiltersMobile ? 'block' : 'hidden'} lg:block lg:col-span-3`}>
          <div className="surface-card rounded-xl p-5 space-y-4 sticky top-20">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-[#0d1520]">Filter Inventory</h2>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs text-[#1e5eff] hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#526072] mb-1 font-medium">Condition</label>
                <div className="grid grid-cols-3 gap-1 bg-[#f1f3f6] p-1 rounded-lg">
                  {[
                    { val: '', label: 'All' },
                    { val: 'new', label: 'New' },
                    { val: 'used', label: 'Used' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setCondition(opt.val)}
                      className={`py-1.5 rounded-md font-medium transition-colors ${
                        condition === opt.val ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">Brand</label>
                <select value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">All Manufacturers</option>
                  {filters.manufacturers.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">Fuel Type</label>
                <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">All Fuels</option>
                  {filters.fuelTypes.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">Transmission</label>
                <select value={transmission} onChange={(e) => setTransmission(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">All Transmissions</option>
                  {filters.transmissions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">Body Type</label>
                <select value={bodyType} onChange={(e) => setBodyType(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">All Body Types</option>
                  {filters.bodyTypes.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">City / Location</label>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">All Cities</option>
                  {filters.cities.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[#526072] mb-1 font-medium">Verified Dealership</label>
                <select value={dealerId} onChange={(e) => setDealerId(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2.5 py-2 bg-white">
                  <option value="">Any Dealership</option>
                  {filters.dealers.map((d) => <option key={d.id} value={d.id}>{d.companyName}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#526072] mb-1 font-medium">Seats</label>
                  <select value={seats} onChange={(e) => setSeats(e.target.value)} className="w-full border border-[#e2e6ec] rounded-lg px-2 py-2 bg-white">
                    <option value="">Any</option>
                    <option value="5">5 Seats</option>
                    <option value="7">7 Seats</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#526072] mb-1 font-medium">Max (₹ L)</label>
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={maxPriceLakhs}
                    onChange={(e) => setMaxPriceLakhs(e.target.value)}
                    placeholder="e.g. 30"
                    className="w-full border border-[#e2e6ec] rounded-lg px-2 py-2 bg-white tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="rounded border-[#cbd2dc] text-[#1e5eff]"
                />
                <span className="text-[#0d1520] font-medium">In stock & available only</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9">
          {error && (
            <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="surface-card rounded-xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-[#e9edf2]" />
                  <div className="p-4 space-y-2">
                    <div className="h-3 bg-[#e9edf2] rounded w-1/2" />
                    <div className="h-5 bg-[#e9edf2] rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="surface-card rounded-xl p-12 text-center">
              <p className="font-display font-semibold text-lg text-[#0d1520]">No vehicles match your filters</p>
              <p className="text-sm text-[#526072] mt-1">Try broadening your price ceiling or clearing a filter.</p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-4 px-4 py-2 rounded-lg bg-[#0d1520] text-white text-xs font-semibold"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {vehicles.map((v) => (
                <VehicleCard
                  key={v.id}
                  vehicle={v}
                  currency={currency}
                  isSaved={wishlistIds.includes(v.id)}
                  isCompared={compareList.some((c) => c.id === v.id)}
                  onOpen={(id) => onNavigate({ name: 'car', id })}
                  onToggleSave={onToggleSave}
                  onToggleCompare={onToggleCompare}
                  labels={labels}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating Compare Tray */}
      {compareList.length > 0 && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-30 bg-[#0d1520] text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-4 text-xs">
          <span className="font-medium whitespace-nowrap">
            {compareList.length} selected for comparison
          </span>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'compare' })}
            className="px-3 py-1.5 rounded-md bg-[#1e5eff] text-white font-semibold hover:bg-[#1449d6] whitespace-nowrap"
          >
            Compare Now
          </button>
        </div>
      )}
    </div>
  );
};
