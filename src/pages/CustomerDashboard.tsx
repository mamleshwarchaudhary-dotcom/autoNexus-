import React, { useEffect, useState } from 'react';
import {
  Heart,
  Clock,
  Building2,
  MessageSquare,
  CalendarCheck,
  Bell,
  Gift,
  CreditCard,
  User,
  Copy,
  Check,
  LogOut,
  Share2,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { SUPPORTED_LANGUAGES } from '../lib/i18n.ts';
import { formatExactMoney } from '../lib/currencies.ts';
import type { AppPage, AuthUser, LanguageCode, VehicleRecord } from '../types.ts';

interface CustomerDashboardProps {
  user: AuthUser;
  initialTab?: string;
  currency: string;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onToggleSave: (id: number) => void;
  onNavigate: (page: AppPage) => void;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  user,
  initialTab = 'profile',
  currency,
  onUserUpdated,
  onLogout,
  onToggleSave,
  onNavigate,
}) => {
  const [tab, setTab] = useState(initialTab);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  const [profile, setProfile] = useState({
    fullName: user.fullName,
    phone: user.phone || '',
    location: user.location || '',
    language: user.language,
    currency: user.currency,
  });

  const load = () => {
    setLoading(true);
    apiRequest('/api/customer/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg('');
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(profile),
      });
      onUserUpdated(res.user);
      setSaveMsg('Profile and preferences saved.');
    } catch (err: any) {
      setSaveMsg(err.message);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(user.referralCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const markNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    load();
  };

  const shareUrl = `${window.location.origin}/?ref=${user.referralCode}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Explore verified car dealerships on autoNexus. Use my referral code ${user.referralCode}: ${shareUrl}`,
  )}`;

  const navItems = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'recent', label: 'Recently Viewed', icon: Clock },
    { id: 'dealers', label: 'Saved Dealers', icon: Building2 },
    { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'referrals', label: 'Referrals', icon: Gift },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs text-[#526072]">Customer Workspace{user.isDemo ? ' · Demonstration Account' : ''}</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">{user.fullName}</h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium hover:bg-[#f7f8fa]"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3">
          <nav className="surface-card rounded-xl p-2 space-y-0.5 flex lg:flex-col overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    tab === item.id
                      ? 'bg-[#0d1520] text-white'
                      : 'text-[#526072] hover:bg-[#f7f8fa] hover:text-[#0d1520]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="surface-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Personal Information & Preferences</h2>
              {saveMsg && <p className="text-xs text-[#1e5eff] font-medium">{saveMsg}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs text-[#526072] mb-1">Full Name</label>
                  <input value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block text-xs text-[#526072] mb-1">Mobile Number</label>
                  <input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block text-xs text-[#526072] mb-1">Location</label>
                  <input value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block text-xs text-[#526072] mb-1">Preferred Language</label>
                  <select
                    value={profile.language}
                    onChange={(e) => setProfile({ ...profile, language: e.target.value as LanguageCode })}
                    className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 bg-white"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.nativeName} — {l.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#1e5eff] text-white text-xs font-semibold hover:bg-[#1449d6]">
                Save Changes
              </button>
            </form>
          )}

          {tab === 'wishlist' && (
            <div className="surface-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Saved Wishlist</h2>
              {loading ? (
                <p className="text-sm text-[#526072]">Loading saved vehicles...</p>
              ) : (data?.wishlist?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">Your wishlist is empty. Save vehicles to track price and stock changes.</p>
              ) : (
                <div className="divide-y divide-[#eef0f3]">
                  {data.wishlist.map((v: VehicleRecord & { dealerName?: string }) => (
                    <div key={v.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img src={v.images[0]} alt={v.model} referrerPolicy="no-referrer" className="w-20 h-14 object-cover rounded-lg bg-[#eef0f3]" />
                        <div>
                          <button type="button" onClick={() => onNavigate({ name: 'car', id: v.id })} className="font-semibold text-sm text-[#0d1520] hover:text-[#1e5eff]">
                            {v.manufacturer} {v.model} {v.variant}
                          </button>
                          <p className="text-xs text-[#526072]">{v.dealerName} · {v.stockStatus} ({v.stockQuantity} units)</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-semibold tabular-nums">{formatExactMoney(v.exShowroomPriceInr, currency)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onToggleSave(v.id);
                            setTimeout(load, 250);
                          }}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'recent' && (
            <div className="surface-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Recently Viewed Vehicles</h2>
              {(data?.recentlyViewed?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">Vehicles you inspect will appear here automatically.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {data.recentlyViewed.map((v: VehicleRecord) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onNavigate({ name: 'car', id: v.id })}
                      className="flex items-center gap-3 border border-[#e2e6ec] rounded-lg p-3 text-left hover:border-[#1e5eff]"
                    >
                      <img src={v.images[0]} alt="" referrerPolicy="no-referrer" className="w-16 h-12 rounded object-cover" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{v.manufacturer} {v.model}</p>
                        <p className="text-xs font-mono text-[#526072]">{formatExactMoney(v.exShowroomPriceInr, currency)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'dealers' && (
            <div className="surface-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Saved Dealerships</h2>
              {(data?.savedDealers?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">No saved dealerships yet.</p>
              ) : (
                <div className="divide-y divide-[#eef0f3]">
                  {data.savedDealers.map((d: any) => (
                    <button key={d.id} type="button" onClick={() => onNavigate({ name: 'dealer', id: d.id })} className="w-full py-3 flex justify-between items-center text-left hover:text-[#1e5eff]">
                      <span className="font-medium text-sm">{d.companyName} · {d.city}</span>
                      <span className="text-xs text-[#526072]">{d.verificationStatus}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'enquiries' && (
            <div className="surface-card rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Purchase Enquiries</h2>
              {(data?.enquiries?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">No enquiries submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.enquiries.map((e: any) => (
                    <div key={e.id} className="border border-[#e2e6ec] rounded-lg p-4 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-2 text-xs text-[#526072]">
                        <span className="font-semibold text-[#0d1520]">{e.vehicleLabel}</span>
                        <span>{e.status}</span>
                      </div>
                      <p className="text-xs text-[#526072]">{e.dealerName}</p>
                      <p className="text-sm text-[#0d1520]">{e.message}</p>
                      {e.dealerReply && (
                        <div className="mt-2 pt-2 border-t border-[#eef0f3] text-xs text-[#1e5eff]">
                          <strong>Dealer reply:</strong> {e.dealerReply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="surface-card rounded-xl p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Reservation & Booking History</h2>
              {(data?.bookings?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">No reservations recorded yet.</p>
              ) : (
                <table className="w-full text-sm text-left min-w-[520px]">
                  <thead>
                    <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Vehicle</th>
                      <th className="py-2 pr-3">Method</th>
                      <th className="py-2 pr-3 text-right">Deposit</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {data.bookings.map((b: any) => (
                      <tr key={b.id}>
                        <td className="py-3 pr-3 font-mono text-xs">{b.bookingCode}</td>
                        <td className="py-3 pr-3">{b.vehicleLabel} ({b.selectedColor})</td>
                        <td className="py-3 pr-3 text-xs text-[#526072]">{b.paymentMethod}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatExactMoney(b.depositAmountInr, currency)}</td>
                        <td className="py-3 text-right text-xs">{b.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="surface-card rounded-xl p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Payment & Transaction Ledger</h2>
              {(data?.payments?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">No payment records yet.</p>
              ) : (
                <table className="w-full text-sm text-left min-w-[520px]">
                  <thead>
                    <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Purpose</th>
                      <th className="py-2 pr-3">Gateway Mode</th>
                      <th className="py-2 pr-3 text-right">Amount</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {data.payments.map((p: any) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-3 font-mono text-xs">{p.referenceId}</td>
                        <td className="py-3 pr-3 text-xs">{p.purpose.replaceAll('_', ' ')}</td>
                        <td className="py-3 pr-3 text-xs text-[#526072]">{p.gatewayMode}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatExactMoney(p.amountInr, currency)}</td>
                        <td className="py-3 text-right text-xs">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'referrals' && (
            <div className="surface-card rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0d1520]">Referral Centre</h2>
                <p className="text-sm text-[#526072] mt-1">
                  Share your code. Rewards ({formatExactMoney(data?.referralRewardInr ?? 2500, currency)}) are reviewed by administrators and never issued for duplicate accounts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-[#f7f8fa] border border-[#e2e6ec]">
                <span className="font-mono text-lg font-bold text-[#0d1520] tracking-wide">{user.referralCode}</span>
                <button type="button" onClick={handleCopyCode} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d1520] text-white text-xs font-medium">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium text-[#0d1520]">
                  <Share2 className="w-3.5 h-3.5" />
                  Share on WhatsApp
                </a>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#0d1520]">Referral History</h3>
                {(data?.referrals?.length ?? 0) === 0 ? (
                  <p className="text-xs text-[#526072]">No referrals recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#eef0f3] text-sm">
                    {data.referrals.map((r: any) => (
                      <div key={r.id} className="py-2.5 flex justify-between">
                        <span>{r.referredName}</span>
                        <span className="font-mono text-xs">{r.status} · {formatExactMoney(r.rewardAmountInr, currency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="surface-card rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#0d1520]">Notifications</h2>
                <button type="button" onClick={markNotificationsRead} className="text-xs text-[#1e5eff] font-medium hover:underline">
                  Mark all read
                </button>
              </div>
              {(data?.notifications?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">You are all caught up.</p>
              ) : (
                <div className="divide-y divide-[#eef0f3]">
                  {data.notifications.map((n: any) => (
                    <div key={n.id} className={`py-3 ${n.isRead ? 'opacity-65' : ''}`}>
                      <p className="text-sm font-semibold text-[#0d1520]">{n.title}</p>
                      <p className="text-xs text-[#526072] mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
