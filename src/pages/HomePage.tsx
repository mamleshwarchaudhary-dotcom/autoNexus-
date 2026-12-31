import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, ArrowRight, Bot, FileCheck2, Scale } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { VehicleCard } from '../components/VehicleCard.tsx';
import type { AppPage, DealerSummary, VehicleRecord } from '../types.ts';
import type { TranslationKey } from '../lib/i18n.ts';

const HERO_IMG = '/src/assets/images/hero_showroom_sedan_1798373144229.jpg';
const LOUNGE_IMG = '/src/assets/images/dealership_lounge_1798373145700.jpg';

interface HomePageProps {
  currency: string;
  wishlistIds: number[];
  compareList: VehicleRecord[];
  onToggleSave: (id: number) => void;
  onToggleCompare: (v: VehicleRecord) => void;
  onNavigate: (page: AppPage) => void;
  t: (k: TranslationKey) => string;
}

export const HomePage: React.FC<HomePageProps> = ({
  currency,
  wishlistIds,
  compareList,
  onToggleSave,
  onToggleCompare,
  onNavigate,
  t,
}) => {
  const [query, setQuery] = useState('');
  const [featured, setFeatured] = useState<VehicleRecord[]>([]);
  const [dealers, setDealers] = useState<DealerSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ vehicles: VehicleRecord[] }>('/api/vehicles?featured=true&limit=6'),
      apiRequest<{ dealers: DealerSummary[] }>('/api/dealers?verifiedOnly=true'),
    ])
      .then(([vRes, dRes]) => {
        setFeatured(vRes.vehicles);
        setDealers(dRes.dealers.slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({ name: 'explore', query: query.trim() });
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
    <div className="space-y-16 md:space-y-24">
      {/* Section 1: Showroom Hero */}
      <section className="relative bg-[#0d1520] text-white overflow-hidden">
        <img
          src={HERO_IMG}
          alt="autoNexus flagship showroom sedan"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(13,21,32,0.92) 0%, rgba(13,21,32,0.72) 52%, rgba(13,21,32,0.34) 100%)',
          }}
        />
        <div className="relative max-w-[1240px] mx-auto px-4 md:px-6 py-20 md:py-28">
          <div className="max-w-2xl space-y-6">
            <h1 className="font-display font-bold tracking-[-0.025em] leading-[1.08] text-balance text-[clamp(2.1rem,4.4vw,3.6rem)]">
              {t('hero.title')}
            </h1>
            <p className="text-base md:text-lg text-white/80 leading-relaxed max-w-xl">
              {t('hero.subtitle')}
            </p>

            <form
              onSubmit={handleSearch}
              className="flex flex-col sm:flex-row gap-2 bg-white p-2 rounded-xl max-w-xl"
            >
              <div className="flex items-center gap-2.5 px-3 flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#526072] shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('hero.searchPlaceholder')}
                  className="w-full py-2 text-sm text-[#0d1520] placeholder:text-[#7b8794] focus:outline-none bg-transparent"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#1e5eff] text-white text-sm font-semibold hover:bg-[#1449d6] transition-colors whitespace-nowrap shrink-0"
              >
                {t('hero.searchBtn')}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-6 text-sm text-white/80 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'explore' })}
                className="inline-flex items-center gap-1.5 font-medium text-white hover:text-[#93b4ff] transition-colors"
              >
                {t('hero.browseAll')}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'login', tab: 'dealer_register' })}
                className="inline-flex items-center gap-1.5 text-white/80 hover:text-white transition-colors"
              >
                {t('hero.dealerCta')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured & Sponsored Collection */}
      <section className="max-w-[1240px] mx-auto px-4 md:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#0d1520]">
              {t('home.featuredTitle')}
            </h2>
            <p className="mt-1 text-sm text-[#526072]">{t('home.featuredSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'explore' })}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1e5eff] hover:underline whitespace-nowrap shrink-0"
          >
            View all vehicles
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="surface-card rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-[#e9edf2]" />
                <div className="p-4 space-y-3">
                  <div className="h-3 bg-[#e9edf2] rounded w-1/2" />
                  <div className="h-5 bg-[#e9edf2] rounded w-3/4" />
                  <div className="h-8 bg-[#e9edf2] rounded w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((v) => (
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
      </section>

      {/* Section 3: Verified Dealership Network (Split architectural band) */}
      <section className="max-w-[1240px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#e2e6ec] bg-[#eef0f3] min-h-[300px]">
            <img
              src={LOUNGE_IMG}
              alt="Modern verified car dealership showroom lounge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col justify-between gap-6 py-2">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-[-0.02em] text-[#0d1520]">
                {t('home.dealerTitle')}
              </h2>
              <p className="mt-2 text-sm text-[#526072] leading-relaxed max-w-lg">
                {t('home.dealerSubtitle')}
              </p>
            </div>

            <div className="divide-y divide-[#e2e6ec] border-y border-[#e2e6ec]">
              {dealers.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate({ name: 'dealer', id: d.id })}
                  className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/70 px-2 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[#0d1520] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#1e5eff] shrink-0" />
                      <span className="truncate">{d.companyName}</span>
                    </p>
                    <p className="text-xs text-[#526072] mt-0.5">
                      {d.city}, {d.state} · {d.availableStock ?? 0} units available · Rating {d.rating}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#526072] shrink-0" />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'dealers' })}
                className="px-4 py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff] transition-colors"
              >
                Explore Dealership Directory
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'login', tab: 'dealer_register' })}
                className="px-4 py-2.5 rounded-lg border border-[#e2e6ec] bg-white text-[#0d1520] text-sm font-medium hover:bg-[#f7f8fa] transition-colors"
              >
                Apply as a Dealer
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Utility & Advisory Row */}
      <section className="max-w-[1240px] mx-auto px-4 md:px-6">
        <h2 className="font-display text-xl md:text-2xl font-bold tracking-[-0.02em] text-[#0d1520] mb-6">
          {t('home.toolsTitle')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'compare' })}
            className="surface-card surface-card-hover rounded-xl p-6 text-left flex flex-col gap-3"
          >
            <Scale className="w-5 h-5 text-[#1e5eff]" />
            <h3 className="font-display font-semibold text-base text-[#0d1520]">Side-by-Side Comparison</h3>
            <p className="text-sm text-[#526072] leading-relaxed">
              Compare engine output, range, safety ratings, dimensions, warranty, and dealer pricing across up to three vehicles.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'rto' })}
            className="surface-card surface-card-hover rounded-xl p-6 text-left flex flex-col gap-3"
          >
            <FileCheck2 className="w-5 h-5 text-[#1e5eff]" />
            <h3 className="font-display font-semibold text-base text-[#0d1520]">RTO Vehicle Information</h3>
            <p className="text-sm text-[#526072] leading-relaxed">
              Check Indian vehicle registration format and jurisdiction using privacy-compliant authorised lookup flows.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'ai' })}
            className="surface-card surface-card-hover rounded-xl p-6 text-left flex flex-col gap-3"
          >
            <Bot className="w-5 h-5 text-[#1e5eff]" />
            <h3 className="font-display font-semibold text-base text-[#0d1520]">Automotive AI Advisor</h3>
            <p className="text-sm text-[#526072] leading-relaxed">
              Ask budget, EV range, family seating, or listing copywriting questions grounded in live platform inventory.
            </p>
          </button>
        </div>
      </section>
    </div>
  );
};
