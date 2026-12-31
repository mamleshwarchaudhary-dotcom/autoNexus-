import React, { useEffect, useState } from 'react';
import { ShieldCheck, MapPin, Navigation, ExternalLink, Search, Star } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { AppPage, DealerSummary, VehicleRecord } from '../types.ts';
import { VehicleCard } from '../components/VehicleCard.tsx';
import type { TranslationKey } from '../lib/i18n.ts';

interface DealersPageProps {
  onNavigate: (page: AppPage) => void;
}

export const DealersPage: React.FC<DealersPageProps> = ({ onNavigate }) => {
  const [q, setQ] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [dealers, setDealers] = useState<DealerSummary[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locMsg, setLocMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (verifiedOnly) params.set('verifiedOnly', 'true');
    if (coords) {
      params.set('lat', String(coords.lat));
      params.set('lng', String(coords.lng));
    }
    setLoading(true);
    apiRequest<{ dealers: DealerSummary[] }>(`/api/dealers?${params.toString()}`)
      .then((res) => setDealers(res.dealers))
      .finally(() => setLoading(false));
  }, [q, verifiedOnly, coords]);

  const locateMe = () => {
    if (!navigator.geolocation) {
      setLocMsg('Geolocation is not supported by your browser.');
      return;
    }
    setLocMsg('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocMsg('Showing distances from your current location.');
      },
      () => setLocMsg('Location permission declined. You can still browse all dealerships by city.'),
    );
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">Dealership Directory</h1>
          <p className="text-sm text-[#526072] mt-1">
            Only dealerships that pass document review and admin approval display the Verified Dealer badge.
          </p>
        </div>
        <button
          type="button"
          onClick={locateMe}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0d1520] text-white text-xs font-semibold hover:bg-[#1e5eff] transition-colors whitespace-nowrap"
        >
          <Navigation className="w-3.5 h-3.5" />
          Find Dealers Near Me
        </button>
      </div>

      {locMsg && <p className="text-xs text-[#526072]">{locMsg}</p>}

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex-1 flex items-center gap-2 bg-white border border-[#e2e6ec] rounded-lg px-3 py-2">
          <Search className="w-4 h-4 text-[#526072]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search dealership name, city, or state..."
            className="w-full text-sm focus:outline-none"
          />
        </div>
        <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-[#e2e6ec] rounded-lg text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
          />
          Verified dealers only
        </label>
      </div>

      {/* Regional Showroom Map Discovery Strip */}
      <div className="surface-card rounded-xl p-5 bg-[#f2f5f9]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-semibold text-sm text-[#0d1520]">Regional Dealership Locations</h2>
          <span className="text-xs text-[#526072]">Click any showroom card below for turn-by-turn Google Maps directions</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {dealers.map((d) => {
            const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`;
            return (
              <a
                key={d.id}
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white border border-[#e2e6ec] rounded-lg p-3 hover:border-[#1e5eff] transition-colors text-xs"
              >
                <p className="font-semibold text-[#0d1520] truncate">{d.city}</p>
                <p className="text-[#526072] truncate mt-0.5">{d.companyName}</p>
                <p className="font-mono text-[11px] text-[#526072] mt-1 tabular-nums">
                  {d.lat.toFixed(3)}, {d.lng.toFixed(3)}
                </p>
              </a>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-44 rounded-xl bg-[#e9edf2] animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {dealers.map((d) => {
            const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`;
            return (
              <article key={d.id} className="surface-card surface-card-hover rounded-xl p-6 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs inline-flex items-center gap-1 font-medium">
                      {d.verificationStatus === 'approved' ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#1e5eff]" />
                          <span className="text-[#1e5eff]">Verified Dealer</span>
                        </>
                      ) : (
                        <span className="text-[#d95f23]">Pending Verification</span>
                      )}
                      {d.isDemo && <span className="text-[#526072]">· Demo Dealership</span>}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'dealer', id: d.id })}
                      className="font-display font-bold text-lg text-[#0d1520] hover:text-[#1e5eff] text-left block mt-0.5"
                    >
                      {d.companyName}
                    </button>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#0d1520]">
                    <Star className="w-3.5 h-3.5 text-[#d95f23] fill-current" />
                    {d.rating > 0 ? d.rating : 'New'}
                  </span>
                </div>

                <p className="text-xs text-[#526072] leading-relaxed">{d.description}</p>

                <div className="text-xs text-[#526072] space-y-1">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{d.businessAddress}, {d.city}, {d.state}</span>
                  </p>
                  <p className="tabular-nums">
                    {d.listingCount ?? 0} listings · {d.availableStock ?? 0} units in stock
                    {d.distanceKm !== null && d.distanceKm !== undefined ? ` · ${d.distanceKm} km away` : ''}
                  </p>
                </div>

                <div className="mt-auto pt-3 border-t border-[#eef0f3] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'dealer', id: d.id })}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#0d1520] text-white text-xs font-semibold hover:bg-[#1e5eff] transition-colors"
                  >
                    View Showroom & Stock
                  </button>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg border border-[#e2e6ec] text-xs font-medium text-[#0d1520] hover:bg-[#f7f8fa]"
                  >
                    Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface DealerDetailPageProps {
  dealerId: number;
  currency: string;
  wishlistIds: number[];
  compareList: VehicleRecord[];
  onToggleSave: (id: number) => void;
  onToggleCompare: (v: VehicleRecord) => void;
  onNavigate: (page: AppPage) => void;
  t: (k: TranslationKey) => string;
}

export const DealerDetailPage: React.FC<DealerDetailPageProps> = ({
  dealerId,
  currency,
  wishlistIds,
  compareList,
  onToggleSave,
  onToggleCompare,
  onNavigate,
  t,
}) => {
  const [data, setData] = useState<{
    dealer: DealerSummary;
    vehicles: VehicleRecord[];
    reviews: Array<{ id: number; rating: number; comment: string; authorName: string; createdAt: string }>;
  } | null>(null);

  useEffect(() => {
    apiRequest(`/api/dealers/${dealerId}`).then(setData).catch(() => {});
  }, [dealerId]);

  if (!data) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-16">
        <div className="h-48 rounded-xl bg-[#e9edf2] animate-pulse" />
      </div>
    );
  }

  const { dealer, vehicles, reviews } = data;
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${dealer.lat},${dealer.lng}`;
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
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-10">
      <div className="surface-card rounded-xl p-6 md:p-8 flex flex-col md:flex-row justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium inline-flex items-center gap-1.5">
            {dealer.verificationStatus === 'approved' ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#1e5eff]" />
                <span className="text-[#1e5eff]">Verified Dealer</span>
              </>
            ) : (
              <span className="text-[#d95f23]">Verification Status: {dealer.verificationStatus}</span>
            )}
            {dealer.isDemo && <span className="text-[#526072]">· Demonstration Business</span>}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">{dealer.companyName}</h1>
          <p className="text-sm text-[#526072]">{dealer.description}</p>
          <p className="text-xs text-[#526072] pt-1">
            {dealer.businessAddress}, {dealer.city}, {dealer.state} · {dealer.phone} · {dealer.hours}
          </p>
        </div>
        <div className="flex flex-col gap-2 shrink-0 min-w-[200px]">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1e5eff] text-white text-xs font-semibold hover:bg-[#1449d6]"
          >
            Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <p className="text-xs text-center text-[#526072]">Rating: {dealer.rating} ({dealer.reviewCount} reviews)</p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0d1520]">Current Inventory ({vehicles.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((v) => (
            <VehicleCard
              key={v.id}
              vehicle={{ ...v, dealer }}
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
      </section>

      {reviews.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0d1520]">Customer Reviews</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((r) => (
              <div key={r.id} className="surface-card rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0d1520]">{r.authorName}</span>
                  <span className="font-mono text-[#d95f23]">★ {r.rating}/5</span>
                </div>
                <p className="text-sm text-[#526072]">{r.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
