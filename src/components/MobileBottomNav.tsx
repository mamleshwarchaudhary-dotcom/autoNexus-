import React from 'react';
import { Home, Search, Building2, Bot, User } from 'lucide-react';
import type { AppPage, AuthUser } from '../types.ts';

interface MobileBottomNavProps {
  page: AppPage;
  user: AuthUser | null;
  onNavigate: (page: AppPage) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ page, user, onNavigate }) => {
  const dashTarget: AppPage = !user
    ? { name: 'login', tab: 'login' }
    : user.role === 'admin'
      ? { name: 'admin_dashboard' }
      : user.role === 'dealer'
        ? { name: 'dealer_dashboard' }
        : { name: 'customer_dashboard' };

  const items = [
    { id: 'home', label: 'Home', icon: Home, target: { name: 'home' } as AppPage, active: page.name === 'home' },
    { id: 'explore', label: 'Cars', icon: Search, target: { name: 'explore' } as AppPage, active: page.name === 'explore' || page.name === 'car' },
    { id: 'dealers', label: 'Dealers', icon: Building2, target: { name: 'dealers' } as AppPage, active: page.name === 'dealers' || page.name === 'dealer' },
    { id: 'ai', label: 'Advisor', icon: Bot, target: { name: 'ai' } as AppPage, active: page.name === 'ai' },
    {
      id: 'account',
      label: user ? 'Account' : 'Sign In',
      icon: User,
      target: dashTarget,
      active: page.name === 'login' || page.name === 'customer_dashboard' || page.name === 'dealer_dashboard' || page.name === 'admin_dashboard',
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#e2e6ec] h-14 px-1 flex items-center justify-around"
      aria-label="Mobile navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.target)}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] text-[10px] font-medium transition-colors ${
              item.active ? 'text-[#1e5eff]' : 'text-[#526072]'
            }`}
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
