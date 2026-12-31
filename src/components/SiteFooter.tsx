import React from 'react';
import { BrandLogo } from './BrandLogo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { SUPPORTED_LANGUAGES, type TranslationKey } from '../lib/i18n.ts';
import { SUPPORTED_CURRENCIES } from '../lib/currencies.ts';
import type { AppPage, LanguageCode } from '../types.ts';

interface SiteFooterProps {
  language: LanguageCode;
  currency: string;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeCurrency: (curr: string) => void;
  onNavigate: (page: AppPage) => void;
  t: (k: TranslationKey) => string;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  language,
  currency,
  onChangeLanguage,
  onChangeCurrency,
  onNavigate,
  t,
}) => {
  return (
    <footer className="bg-[#0d1520] text-white mt-16 border-t border-white/10">
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4 space-y-4">
            <BrandLogo inverted />
            <p className="text-sm text-white/70 max-w-xs leading-relaxed">{t('footer.tagline')}</p>
            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <p className="font-semibold text-white">Marketplace</p>
            <ul className="space-y-2 text-white/70">
              <li><button type="button" onClick={() => onNavigate({ name: 'explore' })} className="hover:text-white">{t('nav.explore')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'dealers' })} className="hover:text-white">{t('nav.dealers')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'compare' })} className="hover:text-white">{t('nav.compare')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'wishlist' })} className="hover:text-white">{t('nav.wishlist')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'referrals' })} className="hover:text-white">{t('nav.referrals')}</button></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <p className="font-semibold text-white">Services</p>
            <ul className="space-y-2 text-white/70">
              <li><button type="button" onClick={() => onNavigate({ name: 'rto' })} className="hover:text-white">{t('nav.rto')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'ai' })} className="hover:text-white">{t('nav.ai')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'payments' })} className="hover:text-white">{t('nav.payments')}</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'login', tab: 'dealer_register' })} className="hover:text-white">{t('hero.dealerCta')}</button></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <p className="font-semibold text-white">Company</p>
            <ul className="space-y-2 text-white/70">
              <li><button type="button" onClick={() => onNavigate({ name: 'about' })} className="hover:text-white">About Us</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'contact' })} className="hover:text-white">Contact Us</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'help' })} className="hover:text-white">Help Centre</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'privacy' })} className="hover:text-white">Privacy Policy</button></li>
              <li><button type="button" onClick={() => onNavigate({ name: 'terms' })} className="hover:text-white">Terms & Conditions</button></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3 text-sm">
            <div>
              <label htmlFor="footer-lang" className="block text-xs text-white/60 mb-1">
                {t('common.language')}
              </label>
              <select
                id="footer-lang"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#1e5eff]"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-[#0d1520]">
                    {l.nativeName} — {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="footer-curr" className="block text-xs text-white/60 mb-1">
                {t('common.currency')}
              </label>
              <select
                id="footer-curr"
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#1e5eff]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="text-[#0d1520]">
                    {c.code} ({c.symbol.trim()}) — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/55">
          <p>© {new Date().getFullYear()} autoNexus Technologies. Demonstration inventory and dealership listings are clearly labelled.</p>
          <p>Indicative currency estimates · Final quotes issued by dealerships</p>
        </div>
      </div>
    </footer>
  );
};
