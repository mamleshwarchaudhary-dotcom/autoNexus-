import React, { useState } from 'react';
import { FileCheck2, ShieldAlert, Search, Info, Lock } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { TranslationKey } from '../lib/i18n.ts';

interface RtoPageProps {
  t: (k: TranslationKey) => string;
}

interface RtoResult {
  regNumber: string;
  validFormat: boolean;
  decoded: {
    stateCode: string;
    stateName: string;
    rtoDistrictCode: string;
    series: string;
    plateNumber: string;
  };
  liveApiConfigured: boolean;
  notice: string;
  privacyCompliance: string;
}

const SAMPLE_PLATES = ['MH12AB1234', 'DL01CA8899', 'KA03MG4500', 'TN09DE2025'];

export const RtoPage: React.FC<RtoPageProps> = ({ t }) => {
  const [regNumber, setRegNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RtoResult | null>(null);

  const handleLookup = async (plateOverride?: string) => {
    const query = (plateOverride ?? regNumber).trim();
    if (!query) return;
    if (plateOverride) setRegNumber(plateOverride);
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await apiRequest<RtoResult>('/api/rto/lookup', {
        method: 'POST',
        body: JSON.stringify({ regNumber: query }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to validate registration number.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <div className="pb-6 border-b border-black/10">
        <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
          Registration Format &amp; Jurisdiction
        </p>
        <h1 className="text-2xl md:text-3xl font-semibold text-[#0d1520] tracking-tight">
          {t('rto.title')}
        </h1>
        <p className="text-sm text-[#5c6876] mt-1 max-w-2xl">
          {t('rto.subtitle')}
        </p>
      </div>

      <div className="mt-6 surface-card p-5 md:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleLookup();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7a8694] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
              placeholder="Enter registration number (e.g., MH12AB1234)"
              aria-label="Vehicle Registration Number"
              className="w-full pl-10 pr-4 py-3 border border-black/15 rounded-lg text-sm font-mono tracking-wider uppercase text-[#0d1520] placeholder:font-sans placeholder:tracking-normal placeholder:normal-case focus:outline-none focus:border-[#0b5fff]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !regNumber.trim()}
            className="px-6 py-3 bg-[#0d1520] text-white text-sm font-medium rounded-lg hover:bg-[#1a2738] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            {loading ? 'Checking...' : 'Validate & Decode'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5c6876]">
          <span>Try format examples:</span>
          {SAMPLE_PLATES.map((plate) => (
            <button
              key={plate}
              type="button"
              onClick={() => void handleLookup(plate)}
              className="font-mono text-[#0b5fff] hover:underline"
            >
              {plate}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && (
        <div className="mt-6 surface-card overflow-hidden">
          <div className="px-5 py-4 bg-[#0d1520] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="w-5 h-5 text-[#6ea8ff]" />
              <div>
                <p className="text-xs text-white/70">Normalized Registration</p>
                <p className="text-lg font-mono font-semibold tracking-wider tabular-nums">
                  {result.regNumber}
                </p>
              </div>
            </div>
            <span className="text-xs text-white/80">
              Format Valid · {result.liveApiConfigured ? 'Authorized API Enabled' : 'Format Decode Only'}
            </span>
          </div>

          <div className="p-5 md:p-6">
            <dl className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 pb-5 border-b border-black/10">
              <div>
                <dt className="text-xs text-[#5c6876]">State / UT</dt>
                <dd className="text-sm font-semibold text-[#0d1520] mt-1">
                  {result.decoded.stateName} ({result.decoded.stateCode})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5c6876]">RTO District Code</dt>
                <dd className="text-sm font-semibold font-mono text-[#0d1520] mt-1 tabular-nums">
                  {result.decoded.rtoDistrictCode}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5c6876]">Registration Series</dt>
                <dd className="text-sm font-semibold font-mono text-[#0d1520] mt-1">
                  {result.decoded.series || 'Standard'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5c6876]">Serial Number</dt>
                <dd className="text-sm font-semibold font-mono text-[#0d1520] mt-1 tabular-nums">
                  {result.decoded.plateNumber}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-start gap-3 p-4 rounded-lg bg-[#f4f6f8] border border-black/10 text-sm text-[#334155]">
              <Info className="w-4 h-4 text-[#0b5fff] mt-0.5 shrink-0" />
              <div className="space-y-1.5">
                <p className="font-medium text-[#0d1520]">Data Source Disclosure</p>
                <p>{result.notice}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card p-5 space-y-2">
          <div className="flex items-center gap-2 text-[#0d1520] font-semibold text-sm">
            <Lock className="w-4 h-4 text-[#0b5fff]" />
            Privacy &amp; Compliance
          </div>
          <p className="text-sm text-[#5c6876] leading-relaxed">
            Private owner identity details are never exposed. autoNexus uses authorised government-partner APIs only when configured with valid credentials and never scrapes official transport portals.
          </p>
        </div>

        <div className="surface-card p-5 space-y-2">
          <div className="flex items-center gap-2 text-[#0d1520] font-semibold text-sm">
            <FileCheck2 className="w-4 h-4 text-[#0b5fff]" />
            Live API Readiness
          </div>
          <p className="text-sm text-[#5c6876] leading-relaxed">
            When authorized RTO credentials are connected server-side, registration, fuel class, insurance validity, fitness, and PUC summary fields can be returned without altering the buyer workflow.
          </p>
        </div>
      </div>
    </div>
  );
};
