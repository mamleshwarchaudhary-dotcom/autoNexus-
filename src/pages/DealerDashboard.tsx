import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import {
  LayoutDashboard,
  CarFront,
  MessageSquare,
  Megaphone,
  Building2,
  Plus,
  Trash2,
  ShieldCheck,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatMoneyFromInr, formatExactMoney, PROMOTION_PACKAGES } from '../lib/currencies.ts';
import { openRazorpayCheckout, type RazorpayOrderPayload } from '../lib/razorpay.ts';
import type { AuthUser, VehicleRecord } from '../types.ts';

interface DealerDashboardProps {
  user: AuthUser;
  currency: string;
  onLogout: () => void;
}

export const DealerDashboard: React.FC<DealerDashboardProps> = ({ user, currency, onLogout }) => {
  const [tab, setTab] = useState<'analytics' | 'inventory' | 'enquiries' | 'promotions' | 'profile'>('analytics');
  const [chartPeriod, setChartPeriod] = useState<'monthly' | 'weekly'>('monthly');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCar, setNewCar] = useState({
    manufacturer: 'Hyundai',
    model: '',
    variant: '',
    mfgYear: 2026,
    condition: 'new',
    fuelType: 'Petrol',
    transmission: 'Automatic',
    bodyType: 'SUV',
    seatingCapacity: 5,
    exShowroomPriceInr: 1850000,
    onRoadPriceInr: 2150000,
    stockQuantity: 3,
    stockStatus: 'available',
    model3dBodyStyle: 'suv',
    description: '',
  });

  const [promoForm, setPromoForm] = useState<{ vehicleId: string; packageId: string }>({
    vehicleId: '',
    packageId: 'starter_search',
  });

  const load = () => {
    setLoading(true);
    apiRequest('/api/dealer/dashboard')
      .then((res) => {
        setData(res);
        if (!promoForm.vehicleId && res.inventory?.[0]) {
          setPromoForm((p) => ({ ...p, vehicleId: String(res.inventory[0].id) }));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await apiRequest('/api/dealer/vehicles', {
        method: 'POST',
        body: JSON.stringify(newCar),
      });
      setShowAddForm(false);
      setMsg('Vehicle added and published to the marketplace.');
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleQuickUpdate = async (v: VehicleRecord, patch: Record<string, unknown>) => {
    try {
      await apiRequest(`/api/dealer/vehicles/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setMsg(`Updated ${v.manufacturer} ${v.model}.`);
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleDeleteVehicle = async (id: number) => {
    try {
      await apiRequest(`/api/dealer/vehicles/${id}`, { method: 'DELETE' });
      setMsg('Vehicle removed from stock.');
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleReplyEnquiry = async (id: number) => {
    const reply = replyText[id]?.trim();
    if (!reply) return;
    await apiRequest(`/api/dealer/enquiries/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ reply }),
    });
    setReplyText((prev) => ({ ...prev, [id]: '' }));
    setMsg('Reply sent and customer notified.');
    load();
  };

  const handleLaunchPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoForm.vehicleId) return;
    try {
      const res = await apiRequest<{
        payment: { id: number };
        razorpayOrder?: RazorpayOrderPayload | null;
        note: string;
      }>('/api/dealer/promotions', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: Number(promoForm.vehicleId),
          packageId: promoForm.packageId,
          currency,
        }),
      });
      if (res.razorpayOrder) {
        const checkout = await openRazorpayCheckout(res.razorpayOrder, res.payment.id);
        setMsg(checkout.message);
      } else {
        setMsg(res.note);
      }
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const dealer = data?.dealer;
  const summary = data?.summary;

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#526072] inline-flex items-center gap-1.5">
            {dealer?.verificationStatus === 'approved' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-[#1e5eff]" />
                <span className="text-[#1e5eff] font-medium">Verified Dealer</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-[#d95f23]" />
                <span className="text-[#d95f23] font-medium">Status: {dealer?.verificationStatus || 'pending'}</span>
              </>
            )}
            {user.isDemo && <span>· Demo Dealership</span>}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">
            {dealer?.companyName || 'Dealer Workspace'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {dealer?.verificationStatus !== 'approved' && dealer && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Your dealership is currently <strong>{dealer.verificationStatus}</strong>. Verified Dealer badges are only displayed to buyers after administrator document approval.
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
          {msg}
        </div>
      )}

      {/* Horizontal Workspace Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#eef0f3] rounded-xl overflow-x-auto max-w-fit text-xs font-medium">
        {[
          { id: 'analytics', label: 'Sales Analytics', icon: LayoutDashboard },
          { id: 'inventory', label: 'Inventory', icon: CarFront },
          { id: 'enquiries', label: 'Enquiries & Bookings', icon: MessageSquare },
          { id: 'promotions', label: 'Promotions & Ads', icon: Megaphone },
          { id: 'profile', label: 'Dealership Info', icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#e9edf2] animate-pulse" />
      ) : (
        <>
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  ['Total Listings', summary?.totalListings ?? 0],
                  ['Available Stock', summary?.availableStock ?? 0],
                  ['Units Sold (Recorded)', summary?.totalSalesUnits ?? 0],
                  ['Recorded Revenue', formatMoneyFromInr(summary?.totalRevenueInr ?? 0, currency)],
                  ['Reserved Vehicles', summary?.reservedVehicles ?? 0],
                  ['Sold Listings', summary?.soldVehicles ?? 0],
                  ['Customer Enquiries', summary?.enquiriesCount ?? 0],
                  ['Enquiry Conversion', `${summary?.conversionRatePct ?? 0}%`],
                ].map(([label, val]) => (
                  <div key={label as string} className="surface-card rounded-xl p-4">
                    <p className="text-xs text-[#526072]">{label}</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-[#0d1520] mt-1">{val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 surface-card rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-base text-[#0d1520]">Revenue Trend</h2>
                    <div className="flex gap-1 bg-[#f1f3f6] p-1 rounded-lg text-xs">
                      <button type="button" onClick={() => setChartPeriod('monthly')} className={`px-2.5 py-1 rounded ${chartPeriod === 'monthly' ? 'bg-white shadow-xs font-medium' : 'text-[#526072]'}`}>Monthly</button>
                      <button type="button" onClick={() => setChartPeriod('weekly')} className={`px-2.5 py-1 rounded ${chartPeriod === 'weekly' ? 'bg-white shadow-xs font-medium' : 'text-[#526072]'}`}>Weekly</button>
                    </div>
                  </div>
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartPeriod === 'monthly' ? data?.monthlySales || [] : data?.weeklySales || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
                        <XAxis dataKey={chartPeriod === 'monthly' ? 'month' : 'week'} tick={{ fontSize: 11, fill: '#526072' }} />
                        <YAxis tickFormatter={(v) => `₹${(v / 10000000).toFixed(1)}Cr`} tick={{ fontSize: 11, fill: '#526072' }} />
                        <Tooltip formatter={(val: any) => formatExactMoney(Number(val), currency)} />
                        <Line type="monotone" dataKey="revenueInr" stroke="#1e5eff" strokeWidth={2.5} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 surface-card rounded-xl p-6 space-y-4">
                  <h2 className="font-display font-bold text-base text-[#0d1520]">Most Popular Models</h2>
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data?.popularModels || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
                        <XAxis dataKey="model" tick={{ fontSize: 10, fill: '#526072' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#526072' }} />
                        <Tooltip />
                        <Bar dataKey="units" fill="#0d1520" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-display text-lg font-bold text-[#0d1520]">Manage Stock ({data?.inventory?.length ?? 0})</h2>
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e5eff] text-white text-xs font-semibold hover:bg-[#1449d6]"
                >
                  <Plus className="w-4 h-4" />
                  Add Vehicle
                </button>
              </div>

              {showAddForm && (
                <form onSubmit={handleAddVehicle} className="surface-card rounded-xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <input required placeholder="Manufacturer" value={newCar.manufacturer} onChange={(e) => setNewCar({ ...newCar, manufacturer: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-3 py-2" />
                  <input required placeholder="Model (e.g. Alcazar)" value={newCar.model} onChange={(e) => setNewCar({ ...newCar, model: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-3 py-2" />
                  <input required placeholder="Variant" value={newCar.variant} onChange={(e) => setNewCar({ ...newCar, variant: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-3 py-2" />
                  <select value={newCar.condition} onChange={(e) => setNewCar({ ...newCar, condition: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 bg-white">
                    <option value="new">New</option>
                    <option value="used">Pre-Owned</option>
                  </select>
                  <select value={newCar.fuelType} onChange={(e) => setNewCar({ ...newCar, fuelType: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 bg-white">
                    {['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'].map((f) => <option key={f}>{f}</option>)}
                  </select>
                  <select value={newCar.bodyType} onChange={(e) => setNewCar({ ...newCar, bodyType: e.target.value, model3dBodyStyle: e.target.value.toLowerCase() === 'ev' ? 'ev' : e.target.value.toLowerCase() === 'sedan' ? 'sedan' : e.target.value.toLowerCase() === 'hatchback' ? 'hatchback' : 'suv' })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 bg-white">
                    {['SUV', 'Sedan', 'Hatchback', 'MUV', 'Coupe', 'EV'].map((b) => <option key={b}>{b}</option>)}
                  </select>
                  <input required type="number" placeholder="Ex-showroom INR" value={newCar.exShowroomPriceInr} onChange={(e) => setNewCar({ ...newCar, exShowroomPriceInr: Number(e.target.value) })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 tabular-nums" />
                  <input required type="number" placeholder="On-road INR" value={newCar.onRoadPriceInr} onChange={(e) => setNewCar({ ...newCar, onRoadPriceInr: Number(e.target.value) })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 tabular-nums" />
                  <input required type="number" min={0} placeholder="Stock qty" value={newCar.stockQuantity} onChange={(e) => setNewCar({ ...newCar, stockQuantity: Number(e.target.value) })} className="border border-[#e2e6ec] rounded-lg px-3 py-2 tabular-nums" />
                  <textarea className="sm:col-span-3 border border-[#e2e6ec] rounded-lg px-3 py-2" rows={2} placeholder="Vehicle description..." value={newCar.description} onChange={(e) => setNewCar({ ...newCar, description: e.target.value })} />
                  <button type="submit" className="sm:col-span-3 py-2.5 rounded-lg bg-[#0d1520] text-white font-semibold hover:bg-[#1e5eff]">
                    Publish Listing to Marketplace
                  </button>
                </form>
              )}

              <div className="surface-card rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                      <th className="p-3.5">Vehicle</th>
                      <th className="p-3.5">Condition</th>
                      <th className="p-3.5 text-right">Ex-Showroom</th>
                      <th className="p-3.5 text-center">Units</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {(data?.inventory || []).map((v: VehicleRecord) => (
                      <tr key={v.id}>
                        <td className="p-3.5 font-medium text-[#0d1520]">
                          {v.manufacturer} {v.model} <span className="text-[#526072] font-normal">{v.variant}</span>
                          {v.isSponsored && <span className="ml-2 text-[11px] text-[#1e5eff]">Sponsored</span>}
                        </td>
                        <td className="p-3.5 text-xs text-[#526072]">{v.condition}</td>
                        <td className="p-3.5 text-right font-mono tabular-nums">{formatExactMoney(v.exShowroomPriceInr, currency)}</td>
                        <td className="p-3.5 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => handleQuickUpdate(v, { stockQuantity: Math.max(0, v.stockQuantity - 1) })} className="w-6 h-6 rounded border border-[#e2e6ec] text-xs">-</button>
                            <span className="font-mono w-6 text-center tabular-nums">{v.stockQuantity}</span>
                            <button type="button" onClick={() => handleQuickUpdate(v, { stockQuantity: v.stockQuantity + 1 })} className="w-6 h-6 rounded border border-[#e2e6ec] text-xs">+</button>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <select
                            value={v.stockStatus}
                            onChange={(e) => handleQuickUpdate(v, { stockStatus: e.target.value })}
                            className="border border-[#e2e6ec] rounded px-2 py-1 text-xs bg-white"
                          >
                            <option value="available">available</option>
                            <option value="reserved">reserved</option>
                            <option value="sold">sold</option>
                          </select>
                        </td>
                        <td className="p-3.5 text-right">
                          <button type="button" onClick={() => handleDeleteVehicle(v.id)} className="text-[#526072] hover:text-red-600 p-1" aria-label="Delete listing">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'enquiries' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Customer Enquiries</h2>
              {(data?.enquiries?.length ?? 0) === 0 ? (
                <p className="text-sm text-[#526072]">No enquiries yet.</p>
              ) : (
                data.enquiries.map((e: any) => (
                  <div key={e.id} className="surface-card rounded-xl p-5 space-y-2 text-sm">
                    <div className="flex justify-between gap-2 text-xs text-[#526072]">
                      <span className="font-semibold text-[#0d1520]">{e.customerName} · {e.vehicleLabel}</span>
                      <span>{e.status}</span>
                    </div>
                    <p className="text-xs text-[#526072]">{e.customerEmail} · {e.customerPhone}</p>
                    <p className="text-[#0d1520]">{e.message}</p>
                    {e.dealerReply ? (
                      <p className="text-xs text-[#1e5eff] pt-2 border-t border-[#eef0f3]"><strong>Replied:</strong> {e.dealerReply}</p>
                    ) : (
                      <div className="flex gap-2 pt-2">
                        <input
                          value={replyText[e.id] || ''}
                          onChange={(ev) => setReplyText((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                          placeholder="Write reply to customer..."
                          className="flex-1 border border-[#e2e6ec] rounded-lg px-3 py-1.5 text-xs"
                        />
                        <button type="button" onClick={() => handleReplyEnquiry(e.id)} className="px-4 py-1.5 rounded-lg bg-[#0d1520] text-white text-xs font-medium">
                          Send Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'promotions' && (
            <div className="space-y-6">
              <form onSubmit={handleLaunchPromo} className="surface-card rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0d1520]">Promote a Vehicle (Sponsored Placement)</h2>
                <p className="text-xs text-[#526072]">
                  Sponsored vehicles are transparently labelled "Sponsored". Campaigns run in Razorpay sandbox mode when live gateway keys are not configured.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {PROMOTION_PACKAGES.map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setPromoForm((p) => ({ ...p, packageId: pkg.id }))}
                      className={`border rounded-xl p-4 text-left transition-colors ${
                        promoForm.packageId === pkg.id ? 'border-[#1e5eff] bg-blue-50/40' : 'border-[#e2e6ec] bg-white'
                      }`}
                    >
                      <p className="font-display font-bold text-sm text-[#0d1520]">{pkg.name}</p>
                      <p className="font-mono text-lg font-bold text-[#1e5eff] mt-1">{formatExactMoney(pkg.priceInr, currency)}</p>
                      <p className="text-[11px] text-[#526072] mt-1">{pkg.durationDays} days · {pkg.description}</p>
                    </button>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <select
                    value={promoForm.vehicleId}
                    onChange={(e) => setPromoForm((p) => ({ ...p, vehicleId: e.target.value }))}
                    className="flex-1 border border-[#e2e6ec] rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    {(data?.inventory || []).map((v: VehicleRecord) => (
                      <option key={v.id} value={v.id}>{v.manufacturer} {v.model} {v.variant}</option>
                    ))}
                  </select>
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff]">
                    Launch Campaign
                  </button>
                </div>
              </form>

              <div className="surface-card rounded-xl p-6 overflow-x-auto">
                <h3 className="font-display font-bold text-base text-[#0d1520] mb-3">Active Promotion Performance</h3>
                <table className="w-full text-sm text-left min-w-[540px]">
                  <thead>
                    <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                      <th className="py-2 pr-3">Vehicle</th>
                      <th className="py-2 pr-3">Package</th>
                      <th className="py-2 pr-3 text-right">Impressions</th>
                      <th className="py-2 pr-3 text-right">Clicks</th>
                      <th className="py-2 pr-3 text-right">Enquiries</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {(data?.promotions || []).map((p: any) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-3 font-medium">{p.vehicleLabel}</td>
                        <td className="py-3 pr-3 text-xs text-[#526072]">{p.packageName}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{p.impressions.toLocaleString()}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{p.clicks.toLocaleString()}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">{p.enquiriesGenerated}</td>
                        <td className="py-3 text-right text-xs">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'profile' && dealer && (
            <div className="surface-card rounded-xl p-6 space-y-4 text-sm">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">Dealership Profile & Verification Documents</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#526072]">Company Name</p><p className="font-medium">{dealer.companyName}</p></div>
                <div><p className="text-xs text-[#526072]">GSTIN</p><p className="font-mono">{dealer.gstin} ({dealer.gstinFormatValid ? 'Format valid' : 'Invalid format'})</p></div>
                <div><p className="text-xs text-[#526072]">GST Verification API Status</p><p className="font-medium">{dealer.gstinApiStatus}</p></div>
                <div><p className="text-xs text-[#526072]">Address</p><p>{dealer.businessAddress}, {dealer.city}, {dealer.state}</p></div>
              </div>
              <div className="pt-4 border-t border-[#eef0f3]">
                <h3 className="text-xs font-semibold text-[#526072] mb-2">Submitted Documents</h3>
                <ul className="space-y-1.5 text-xs">
                  {(data?.documents || []).map((doc: any) => (
                    <li key={doc.id} className="flex justify-between border border-[#e2e6ec] rounded-lg px-3 py-2">
                      <span>{doc.docType} · {doc.fileName}</span>
                      <span className="font-medium">{doc.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
