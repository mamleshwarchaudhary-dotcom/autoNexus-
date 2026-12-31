import React, { useCallback, useEffect, useState } from 'react';
import { WifiOff, X, CheckCircle2 } from 'lucide-react';
import { SiteHeader } from './components/SiteHeader.tsx';
import { SiteFooter } from './components/SiteFooter.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ExplorePage } from './pages/ExplorePage.tsx';
import { CarDetailPage } from './pages/CarDetailPage.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { DealersPage, DealerDetailPage } from './pages/DealersPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { CustomerDashboard } from './pages/CustomerDashboard.tsx';
import { DealerDashboard } from './pages/DealerDashboard.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AiAssistantPage } from './pages/AiAssistantPage.tsx';
import { RtoPage } from './pages/RtoPage.tsx';
import { PaymentsPage } from './pages/PaymentsPage.tsx';
import { AboutPage, ContactPage, HelpPage, PrivacyPage, TermsPage } from './pages/InfoPages.tsx';
import { apiRequest } from './lib/api.ts';
import { isRtlLanguage, translate, type TranslationKey } from './lib/i18n.ts';
import { firebaseSignOut } from './lib/firebase.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import type { AppPage, AuthUser, LanguageCode, VehicleRecord } from './types.ts';

function loadInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem('anx_lang') as LanguageCode | null;
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function loadInitialCurrency(): string {
  try {
    return window.localStorage.getItem('anx_currency') || 'INR';
  } catch {
    return 'INR';
  }
}

function loadInitialCompare(): VehicleRecord[] {
  try {
    const raw = window.localStorage.getItem('anx_compare');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [page, setPage] = useState<AppPage>({ name: 'home' });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>(loadInitialLanguage);
  const [currency, setCurrency] = useState<string>(loadInitialCurrency);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [compareList, setCompareList] = useState<VehicleRecord[]>(loadInitialCompare);
  const [welcomePopup, setWelcomePopup] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const t = useCallback((k: TranslationKey) => translate(language, k), [language]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtlLanguage(language) ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem('anx_lang', language);
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    try {
      window.localStorage.setItem('anx_currency', currency);
    } catch {
      // ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      window.localStorage.setItem('anx_compare', JSON.stringify(compareList));
    } catch {
      // ignore
    }
  }, [compareList]);

  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthUser | null }>('/api/auth/me')
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        if (res.user?.language) setLanguage(res.user.language);
        if (res.user?.currency) setCurrency(res.user.currency);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      setWishlistIds([]);
      return;
    }
    apiRequest<{ ids: number[] }>('/api/wishlist/ids')
      .then((res) => {
        if (active) setWishlistIds(res.ids || []);
      })
      .catch(() => {
        if (active) setWishlistIds([]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const navigate = useCallback((next: AppPage) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleChangeLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguage(lang);
      if (user) {
        apiRequest('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({ language: lang }),
        }).catch(() => undefined);
      }
    },
    [user],
  );

  const handleChangeCurrency = useCallback(
    (curr: string) => {
      setCurrency(curr);
      if (user) {
        apiRequest('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({ currency: curr }),
        }).catch(() => undefined);
      }
    },
    [user],
  );

  const handleToggleSave = useCallback(
    async (vehicleId: number) => {
      if (!user) {
        showToast('Sign in to save vehicles to your wishlist.');
        navigate({ name: 'login', tab: 'login' });
        return;
      }
      try {
        const res = await apiRequest<{ saved: boolean }>('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ vehicleId }),
        });
        setWishlistIds((prev) =>
          res.saved ? Array.from(new Set([...prev, vehicleId])) : prev.filter((id) => id !== vehicleId),
        );
        showToast(res.saved ? 'Saved to wishlist.' : 'Removed from wishlist.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update wishlist.');
      }
    },
    [navigate, showToast, user],
  );

  const handleToggleCompare = useCallback(
    (vehicle: VehicleRecord) => {
      setCompareList((prev) => {
        if (prev.some((v) => v.id === vehicle.id)) {
          return prev.filter((v) => v.id !== vehicle.id);
        }
        if (prev.length >= 3) {
          showToast('You can compare up to 3 vehicles at once.');
          return prev;
        }
        showToast(`Added ${vehicle.manufacturer} ${vehicle.model} to compare.`);
        return [...prev, vehicle];
      });
    },
    [showToast],
  );

  const handleAuthSuccess = useCallback(
    (authedUser: AuthUser, welcomeMessage?: string) => {
      setUser(authedUser);
      if (authedUser.language) setLanguage(authedUser.language);
      if (authedUser.currency) setCurrency(authedUser.currency);
      if (authedUser.role === 'customer') {
        setWelcomePopup(welcomeMessage || `Welcome back, ${authedUser.fullName}!`);
        navigate({ name: 'customer_dashboard' });
      } else if (authedUser.role === 'dealer') {
        navigate({ name: 'dealer_dashboard' });
      } else {
        navigate({ name: 'admin_dashboard' });
      }
    },
    [navigate],
  );

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
    try {
      await firebaseSignOut();
    } catch {
      // ignore firebase signout error
    }
    setUser(null);
    setWishlistIds([]);
    navigate({ name: 'home' });
    showToast('Signed out.');
  }, [navigate, showToast]);

  const handleUserUpdated = useCallback((updated: AuthUser) => {
    setUser(updated);
    if (updated.language) setLanguage(updated.language);
    if (updated.currency) setCurrency(updated.currency);
    showToast('Profile updated.');
  }, [showToast]);

  const renderPage = () => {
    switch (page.name) {
      case 'home':
        return (
          <HomePage
            currency={currency}
            wishlistIds={wishlistIds}
            compareList={compareList}
            onToggleSave={(id) => void handleToggleSave(id)}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
            t={t}
          />
        );
      case 'explore':
        return (
          <ExplorePage
            initialQuery={page.query}
            initialManufacturer={page.manufacturer}
            initialBodyType={page.bodyType}
            initialCondition={page.condition}
            currency={currency}
            wishlistIds={wishlistIds}
            compareList={compareList}
            onToggleSave={(id) => void handleToggleSave(id)}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
            t={t}
          />
        );
      case 'car':
        return (
          <CarDetailPage
            vehicleId={page.id}
            user={user}
            currency={currency}
            wishlistIds={wishlistIds}
            compareList={compareList}
            onToggleSave={(id) => void handleToggleSave(id)}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
          />
        );
      case 'compare':
        return (
          <ComparePage
            compareList={compareList}
            currency={currency}
            onRemove={(id) => setCompareList((prev) => prev.filter((v) => v.id !== id))}
            onClear={() => setCompareList([])}
            onNavigate={navigate}
          />
        );
      case 'dealers':
        return <DealersPage onNavigate={navigate} />;
      case 'dealer':
        return (
          <DealerDetailPage
            dealerId={page.id}
            currency={currency}
            wishlistIds={wishlistIds}
            compareList={compareList}
            onToggleSave={(id) => void handleToggleSave(id)}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
            t={t}
          />
        );
      case 'login':
        return <AuthPage initialTab={page.tab} onAuthSuccess={handleAuthSuccess} />;
      case 'customer_dashboard':
        if (!authReady) return <div className="py-16 text-center text-sm text-[#5c6876]">Loading account...</div>;
        if (!user) return <AuthPage initialTab="login" onAuthSuccess={handleAuthSuccess} />;
        return (
          <CustomerDashboard
            user={user}
            initialTab={page.tab}
            currency={currency}
            onUserUpdated={handleUserUpdated}
            onLogout={() => void handleLogout()}
            onToggleSave={(id) => void handleToggleSave(id)}
            onNavigate={navigate}
          />
        );
      case 'wishlist':
        if (!authReady) return <div className="py-16 text-center text-sm text-[#5c6876]">Loading wishlist...</div>;
        if (!user) {
          return (
            <div className="max-w-[640px] mx-auto px-4 py-16 text-center space-y-4">
              <h1 className="text-2xl font-semibold text-[#0d1520]">Saved Wishlist</h1>
              <p className="text-sm text-[#5c6876]">Sign in to view and sync your saved vehicles across devices.</p>
              <button
                type="button"
                onClick={() => navigate({ name: 'login', tab: 'login' })}
                className="px-5 py-2.5 bg-[#0d1520] text-white text-sm font-medium rounded-lg hover:bg-[#1a2738]"
              >
                Sign In
              </button>
            </div>
          );
        }
        return (
          <CustomerDashboard
            user={user}
            initialTab="wishlist"
            currency={currency}
            onUserUpdated={handleUserUpdated}
            onLogout={() => void handleLogout()}
            onToggleSave={(id) => void handleToggleSave(id)}
            onNavigate={navigate}
          />
        );
      case 'referrals':
        if (!authReady) return <div className="py-16 text-center text-sm text-[#5c6876]">Loading referrals...</div>;
        if (!user) {
          return (
            <div className="max-w-[640px] mx-auto px-4 py-16 text-center space-y-4">
              <h1 className="text-2xl font-semibold text-[#0d1520]">Referral Centre</h1>
              <p className="text-sm text-[#5c6876]">Sign in to access your personal referral code and track reward status.</p>
              <button
                type="button"
                onClick={() => navigate({ name: 'login', tab: 'login' })}
                className="px-5 py-2.5 bg-[#0d1520] text-white text-sm font-medium rounded-lg hover:bg-[#1a2738]"
              >
                Sign In
              </button>
            </div>
          );
        }
        return (
          <CustomerDashboard
            user={user}
            initialTab="referrals"
            currency={currency}
            onUserUpdated={handleUserUpdated}
            onLogout={() => void handleLogout()}
            onToggleSave={(id) => void handleToggleSave(id)}
            onNavigate={navigate}
          />
        );
      case 'dealer_dashboard':
        if (!authReady) return <div className="py-16 text-center text-sm text-[#5c6876]">Loading dealership dashboard...</div>;
        if (!user || user.role !== 'dealer') {
          return <AuthPage initialTab="login" onAuthSuccess={handleAuthSuccess} />;
        }
        return <DealerDashboard user={user} currency={currency} onLogout={() => void handleLogout()} />;
      case 'admin_dashboard':
        if (!authReady) return <div className="py-16 text-center text-sm text-[#5c6876]">Loading admin console...</div>;
        if (!user || user.role !== 'admin') {
          return <AuthPage initialTab="login" onAuthSuccess={handleAuthSuccess} />;
        }
        return <AdminDashboard user={user} currency={currency} onLogout={() => void handleLogout()} />;
      case 'rto':
        return <RtoPage t={t} />;
      case 'ai':
        return <AiAssistantPage user={user} initialRole={page.role} onNavigate={navigate} t={t} />;
      case 'payments':
        return (
          <PaymentsPage
            user={user}
            currency={currency}
            onChangeCurrency={handleChangeCurrency}
            onNavigate={navigate}
          />
        );
      case 'about':
        return <AboutPage onNavigate={navigate} />;
      case 'contact':
        return <ContactPage />;
      case 'help':
        return <HelpPage onNavigate={navigate} />;
      case 'privacy':
        return <PrivacyPage />;
      case 'terms':
        return <TermsPage />;
      default:
        return (
          <HomePage
            currency={currency}
            wishlistIds={wishlistIds}
            compareList={compareList}
            onToggleSave={(id) => void handleToggleSave(id)}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
            t={t}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f8] text-[#0d1520] pb-14 md:pb-0">
      {!isOnline && (
        <div className="bg-[#0d1520] text-white text-xs py-2 px-4 flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          <span>You are offline. Cached pages remain readable; live inventory and enquiries require connectivity.</span>
        </div>
      )}

      <SiteHeader
        page={page}
        user={user}
        compareCount={compareList.length}
        t={t}
        onNavigate={navigate}
      />

      <main className="flex-1">{renderPage()}</main>

      <SiteFooter
        language={language}
        currency={currency}
        onChangeLanguage={handleChangeLanguage}
        onChangeCurrency={handleChangeCurrency}
        onNavigate={navigate}
        t={t}
      />

      <MobileBottomNav page={page} user={user} onNavigate={navigate} />

      {welcomePopup && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-popup-title"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-black/10 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#0d1520]">
                <CheckCircle2 className="w-5 h-5 text-[#0b5fff] shrink-0" />
                <h2 id="welcome-popup-title" className="text-lg font-semibold">
                  {welcomePopup}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close welcome dialog"
                onClick={() => setWelcomePopup(null)}
                className="text-[#5c6876] hover:text-[#0d1520] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#5c6876] leading-relaxed">
              Your wishlist, enquiries, bookings, referral code, and language preferences are synced to your account.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setWelcomePopup(null);
                  navigate({ name: 'explore' });
                }}
                className="px-4 py-2 text-sm border border-black/15 rounded-lg text-[#0d1520] hover:bg-[#f4f6f8]"
              >
                Explore Cars
              </button>
              <button
                type="button"
                onClick={() => setWelcomePopup(null)}
                className="px-4 py-2 text-sm bg-[#0d1520] text-white rounded-lg hover:bg-[#1a2738]"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 bg-[#0d1520] text-white text-sm px-4 py-2.5 rounded-lg shadow-lg border border-white/10"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
