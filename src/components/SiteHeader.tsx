import React from 'react';
import { BrandLogo } from './BrandLogo.tsx';
import type { AppPage, AuthUser } from '../types.ts';
import type { TranslationKey } from '../lib/i18n.ts';

interface SiteHeaderProps {
  page: AppPage;
  user: AuthUser | null;
  compareCount: number;
  t: (k: TranslationKey) => string;
  onNavigate: (page: AppPage) => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  page,
  user,
  compareCount,
  t,
  onNavigate,
}) => {
  const navItems: Array<{ label: string; target: AppPage; active: boolean }> = [
    { label: t('nav.explore'), target: { name: 'explore' }, active: page.name === 'explore' || page.name === 'car' },
    { label: t('nav.dealers'), target: { name: 'dealers' }, active: page.name === 'dealers' || page.name === 'dealer' },
    {
      label: compareCount > 0 ? `${t('nav.compare')} (${compareCount})` : t('nav.compare'),
      target: { name: 'compare' },
      active: page.name === 'compare',
    },
    { label: t('nav.rto'), target: { name: 'rto' }, active: page.name === 'rto' },
    { label: t('nav.ai'), target: { name: 'ai' }, active: page.name === 'ai' },
  ];

  const handlePrimaryAction = () => {
    if (!user) {
      onNavigate({ name: 'login', tab: 'login' });
    } else if (user.role === 'admin') {
      onNavigate({ name: 'admin_dashboard' });
    } else if (user.role === 'dealer') {
      onNavigate({ name: 'dealer_dashboard' });
    } else {
      onNavigate({ name: 'customer_dashboard' });
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-[#e2e6ec]">
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="focus-visible:outline-2 rounded-md whitespace-nowrap shrink-0"
          aria-label="autoNexus home"
        >
          <BrandLogo />
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.target.name}
              type="button"
              onClick={() => onNavigate(item.target)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 ${
                item.active
                  ? 'text-[#0d1520] border-[#1e5eff]'
                  : 'text-[#526072] border-transparent hover:text-[#0d1520]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={handlePrimaryAction}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0d1520] text-white hover:bg-[#1e5eff] transition-colors whitespace-nowrap shrink-0"
        >
          {user ? t('nav.dashboard') : t('nav.signin')}
        </button>
      </div>
    </header>
  );
};
