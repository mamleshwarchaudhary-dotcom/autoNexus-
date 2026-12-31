import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  MapPin,
  Heart,
  Scale,
  Box,
  Image as ImageIcon,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { Car3DViewer } from '../components/Car3DViewer.tsx';
import { formatExactMoney } from '../lib/currencies.ts';
import { openRazorpayCheckout, type RazorpayOrderPayload } from '../lib/razorpay.ts';
import type { AppPage, AuthUser, DealerSummary, VehicleRecord } from '../types.ts';

interface CarDetailPageProps {
  vehicleId: number;
  user: AuthUser | null;
  currency: string;
  wishlistIds: number[];
  compareList: VehicleRecord[];
  onToggleSave: (id: number) => void;
  onToggleCompare: (v: VehicleRecord) => void;
  onNavigate: (page: AppPage) => void;
}

interface DealerStockRow {
  id: number;
  variant: string;
  exShowroomPriceInr: number;
  stockQuantity: number;
  stockStatus: string;
  updatedAt: string;
  dealerId: number;
  dealerName: string;
  city: string;
  verificationStatus: string;
}

export const CarDetailPage: React.FC<CarDetailPageProps> = ({
  vehicleId,
  user,
  currency,
  wishlistIds,
  compareList,
  onToggleSave,
  onToggleCompare,
  onNavigate,
}) => {
  const [vehicle, setVehicle] = useState<VehicleRecord | null>(null);
  const [dealer, setDealer] = useState<DealerSummary | null>(null);
  const [dealerStock, setDealerStock] = useState<DealerStockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [mediaMode, setMediaMode] = useState<'gallery' | '3d'>('gallery');
  const [activeImage, setActiveImage] = useState(0);
  const [selectedColorHex, setSelectedColorHex] = useState('#2b333d');
  const [selectedColorName, setSelectedColorName] = useState('Standard');

  const [actionTab, setActionTab] = useState<'enquiry' | 'reserve'>('enquiry');
  const [enqForm, setEnqForm] = useState({
    customerName: user?.fullName || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    message: 'I would like to schedule a test drive and request an on-road quotation.',
    financeInterested: false,
  });
  const [reserveMethod, setReserveMethod] = useState<'card' | 'upi' | 'netbanking' | 'cash_at_dealer' | 'finance'>('upi');
  const [reserveNotes, setReserveNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    setError('');
    setFeedback(null);
    apiRequest<{ vehicle: VehicleRecord; dealer: DealerSummary; dealerStock: DealerStockRow[] }>(
      `/api/vehicles/${vehicleId}`,
    )
      .then((res) => {
        setVehicle(res.vehicle);
        setDealer(res.dealer);
        setDealerStock(res.dealerStock);
        const firstColor = res.vehicle.colors?.[0];
        if (firstColor) {
          setSelectedColorHex(firstColor.hex);
          setSelectedColorName(firstColor.name);
        }
        setMediaMode(res.vehicle.has3dModel ? 'gallery' : 'gallery');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [vehicleId]);

  useEffect(() => {
    if (user) {
      setEnqForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.fullName,
        customerEmail: prev.customerEmail || user.email,
        customerPhone: prev.customerPhone || user.phone || '',
      }));
    }
  }, [user]);

  const handleEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({ vehicleId: vehicle.id, ...enqForm }),
      });
      setFeedback({ type: 'ok', text: 'Enquiry sent directly to the dealership. You will be notified when they reply.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate({ name: 'login', tab: 'login' });
      return;
    }
    if (!vehicle) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{
        booking: { bookingCode: string };
        payment: { id: number };
        razorpayOrder?: RazorpayOrderPayload | null;
        note: string;
      }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: vehicle.id,
          selectedColor: selectedColorName,
          paymentMethod: reserveMethod,
          currency,
          depositAmountInr: 25000,
          notes: reserveNotes,
        }),
      });
      if (res.razorpayOrder) {
        const checkout = await openRazorpayCheckout(res.razorpayOrder, res.payment.id);
        setFeedback({
          type: checkout.verified ? 'ok' : 'err',
          text: `Reservation ${res.booking.bookingCode}: ${checkout.message}`,
        });
      } else {
        setFeedback({ type: 'ok', text: `Reservation ${res.booking.bookingCode} recorded. ${res.note}` });
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-16">
        <div className="h-[440px] rounded-xl bg-[#e9edf2] animate-pulse" />
      </div>
    );
  }

  if (error || !vehicle || !dealer) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-16 text-center space-y-4">
        <p className="font-display text-xl font-bold text-[#0d1520]">{error || 'Vehicle not found'}</p>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'explore' })}
          className="px-4 py-2 rounded-lg bg-[#0d1520] text-white text-sm"
        >
          Back to Marketplace
        </button>
      </div>
    );
  }

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${dealer.lat},${dealer.lng}`;
  const isSaved = wishlistIds.includes(vehicle.id);
  const isCompared = compareList.some((c) => c.id === vehicle.id);

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8">
      <button
        type="button"
        onClick={() => onNavigate({ name: 'explore' })}
        className="inline-flex items-center gap-1.5 text-sm text-[#526072] hover:text-[#0d1520] mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Media + 3D Viewer + Full Specifications */}
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#eef0f3]">
                <button
                  type="button"
                  onClick={() => setMediaMode('gallery')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    mediaMode === 'gallery' ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Gallery
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode('3d')}
                  disabled={!vehicle.has3dModel}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    mediaMode === '3d'
                      ? 'bg-white text-[#0d1520] shadow-xs'
                      : vehicle.has3dModel
                        ? 'text-[#526072]'
                        : 'text-[#9aa5b4] cursor-not-allowed'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  {vehicle.has3dModel ? '3D Showroom' : '3D Unavailable'}
                </button>
              </div>
              {!vehicle.has3dModel && (
                <p className="text-xs text-[#526072]">
                  No 3D asset is currently published for this listing — viewing studio gallery.
                </p>
              )}
            </div>

            {mediaMode === '3d' && vehicle.has3dModel ? (
              <Car3DViewer
                bodyStyle={vehicle.model3dBodyStyle}
                colors={vehicle.colors}
                selectedColorHex={selectedColorHex}
                onSelectColor={(hex, name) => {
                  setSelectedColorHex(hex);
                  setSelectedColorName(name);
                }}
                title={`${vehicle.manufacturer} ${vehicle.model}`}
              />
            ) : (
              <div className="space-y-3">
                <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#e2e6ec] bg-[#eef0f3]">
                  <img
                    src={vehicle.images[activeImage] || vehicle.images[0]}
                    alt={`${vehicle.manufacturer} ${vehicle.model}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                {vehicle.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {vehicle.images.map((img, i) => (
                      <button
                        key={img + i}
                        type="button"
                        onClick={() => setActiveImage(i)}
                        className={`w-24 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                          activeImage === i ? 'border-[#1e5eff]' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Description */}
          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-[#0d1520]">Overview</h2>
            <p className="text-sm text-[#526072] leading-relaxed">{vehicle.description}</p>
          </section>

          {/* Complete Technical Specifications Table */}
          <section className="surface-card rounded-xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0d1520]">Specifications & Dimensions</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-y-5 gap-x-4 text-sm">
              {[
                ['Fuel Type', vehicle.fuelType],
                ['Transmission', vehicle.transmission],
                ['Body Type', vehicle.bodyType],
                ['Seating', `${vehicle.seatingCapacity} seats · ${vehicle.doors} doors`],
                ['Displacement', vehicle.displacementCc > 0 ? `${vehicle.displacementCc} cc` : 'Electric Drive'],
                ['Power', `${vehicle.horsepower} PS`],
                ['Torque', `${vehicle.torqueNm} Nm`],
                ['Mileage / Range', vehicle.mileageKmpl],
                ['Boot Capacity', `${vehicle.bootCapacityL} L`],
                ['Dimensions (L×W×H)', `${vehicle.lengthMm}×${vehicle.widthMm}×${vehicle.heightMm} mm`],
                ['Wheelbase', `${vehicle.wheelbaseMm} mm`],
                ['Airbags', `${vehicle.airbags}`],
                ['Warranty', vehicle.warrantyInfo],
                ['Insurance Est.', formatExactMoney(vehicle.insuranceEstimateInr, currency)],
                ['Condition', vehicle.condition === 'new' ? 'New' : `Pre-Owned (${vehicle.kmDriven.toLocaleString('en-IN')} km)`],
                ['Ownership', vehicle.condition === 'new' ? 'Factory New' : `${vehicle.ownerCount} owner(s)`],
              ].map(([label, value]) => (
                <div key={label} className="border-t border-[#eef0f3] pt-3">
                  <p className="text-[11px] text-[#526072]">{label}</p>
                  <p className="font-medium text-[#0d1520] mt-0.5 tabular-nums">{value}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Features Lists */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              ['Safety Features', vehicle.safetyFeatures],
              ['Infotainment', vehicle.infotainmentFeatures],
              ['Interior Features', vehicle.interiorFeatures],
              ['Exterior Features', vehicle.exteriorFeatures],
            ].map(([heading, list]) => (
              <div key={heading as string} className="surface-card rounded-xl p-5">
                <h3 className="font-display font-semibold text-sm text-[#0d1520] mb-3">{heading as string}</h3>
                <ul className="space-y-1.5 text-sm text-[#526072]">
                  {(list as string[]).map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1e5eff] shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {/* Cross-Dealer Stock Table */}
          {dealerStock.length > 0 && (
            <section className="surface-card rounded-xl p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-lg font-bold text-[#0d1520]">
                Availability Across Dealerships
              </h2>
              <table className="w-full text-sm text-left min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#e2e6ec] text-xs text-[#526072]">
                    <th className="py-2 pr-4 font-medium">Dealership</th>
                    <th className="py-2 pr-4 font-medium">Variant</th>
                    <th className="py-2 pr-4 font-medium">Stock</th>
                    <th className="py-2 pr-4 font-medium text-right">Ex-Showroom</th>
                    <th className="py-2 font-medium text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {dealerStock.map((s) => (
                    <tr key={s.id} className={s.id === vehicle.id ? 'bg-[#f7f8fa]' : ''}>
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'dealer', id: s.dealerId })}
                          className="font-medium text-[#0d1520] hover:text-[#1e5eff] inline-flex items-center gap-1"
                        >
                          {s.verificationStatus === 'approved' && <ShieldCheck className="w-3.5 h-3.5 text-[#1e5eff]" />}
                          {s.dealerName} · {s.city}
                        </button>
                      </td>
                      <td className="py-3 pr-4 text-[#526072]">{s.variant}</td>
                      <td className="py-3 pr-4 tabular-nums">{s.stockQuantity} ({s.stockStatus})</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium">
                        {formatExactMoney(s.exShowroomPriceInr, currency)}
                      </td>
                      <td className="py-3 text-right text-xs text-[#526072] tabular-nums">
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>

        {/* Right: Contiguous Purchase / Enquiry Sticky Module */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          <div className="surface-card rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs text-[#526072]">
                {vehicle.manufacturer} · {vehicle.mfgYear} · {vehicle.condition === 'new' ? 'New' : 'Pre-Owned'}
                {vehicle.isSponsored ? ' · Sponsored' : ''}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#0d1520] mt-1">
                {vehicle.model} {vehicle.variant}
              </h1>
            </div>

            <div className="flex items-baseline justify-between border-y border-[#eef0f3] py-4">
              <div>
                <p className="text-xs text-[#526072]">Ex-Showroom</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#0d1520]">
                  {formatExactMoney(vehicle.exShowroomPriceInr, currency)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#526072]">On-Road Est.</p>
                <p className="font-mono tabular-nums text-sm font-medium text-[#526072]">
                  {formatExactMoney(vehicle.onRoadPriceInr, currency)}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#526072]">
              Stock: <strong className="text-[#0d1520]">{vehicle.stockQuantity} units ({vehicle.stockStatus})</strong>
              {' · '}Views: <span className="tabular-nums">{vehicle.viewsCount}</span>
            </p>

            {/* Color Selection */}
            {vehicle.colors?.length > 0 && (
              <div>
                <p className="text-xs text-[#526072] mb-2">
                  Selected Finish: <strong className="text-[#0d1520]">{selectedColorName}</strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  {vehicle.colors.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => {
                        setSelectedColorHex(c.hex);
                        setSelectedColorName(c.name);
                      }}
                      style={{ backgroundColor: c.hex }}
                      className={`w-7 h-7 rounded-full border ${
                        selectedColorHex === c.hex ? 'ring-2 ring-[#1e5eff] ring-offset-2 border-white' : 'border-[#cbd2dc]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onToggleSave(vehicle.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border ${
                  isSaved ? 'bg-[#0d1520] text-white border-[#0d1520]' : 'bg-white border-[#e2e6ec] text-[#0d1520]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => onToggleCompare(vehicle)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border ${
                  isCompared ? 'bg-[#1e5eff] text-white border-[#1e5eff]' : 'bg-white border-[#e2e6ec] text-[#0d1520]'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                Compare
              </button>
            </div>

            {/* Action Tabs: Enquiry vs Reserve Deposit */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#f1f3f6] rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setActionTab('enquiry');
                  setFeedback(null);
                }}
                className={`py-2 rounded-md ${actionTab === 'enquiry' ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'}`}
              >
                Send Enquiry
              </button>
              <button
                type="button"
                onClick={() => {
                  setActionTab('reserve');
                  setFeedback(null);
                }}
                className={`py-2 rounded-md ${actionTab === 'reserve' ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072]'}`}
              >
                Reserve Vehicle
              </button>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {actionTab === 'enquiry' ? (
              <form onSubmit={handleEnquiry} className="space-y-3 text-sm">
                <input
                  required
                  type="text"
                  placeholder="Full name"
                  value={enqForm.customerName}
                  onChange={(e) => setEnqForm({ ...enqForm, customerName: e.target.value })}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Email address"
                  value={enqForm.customerEmail}
                  onChange={(e) => setEnqForm({ ...enqForm, customerEmail: e.target.value })}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  required
                  type="tel"
                  placeholder="Mobile number"
                  value={enqForm.customerPhone}
                  onChange={(e) => setEnqForm({ ...enqForm, customerPhone: e.target.value })}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 text-xs"
                />
                <textarea
                  required
                  rows={3}
                  value={enqForm.message}
                  onChange={(e) => setEnqForm({ ...enqForm, message: e.target.value })}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 text-xs"
                />
                <label className="flex items-center gap-2 text-xs text-[#526072]">
                  <input
                    type="checkbox"
                    checked={enqForm.financeInterested}
                    onChange={(e) => setEnqForm({ ...enqForm, financeInterested: e.target.checked })}
                  />
                  Request loan / financing quote
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#1e5eff] text-white text-sm font-semibold hover:bg-[#1449d6] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Sending...' : 'Send Enquiry to Dealer'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleReserve} className="space-y-3 text-xs">
                <p className="text-[#526072] leading-relaxed">
                  Refundable platform reservation deposit: <strong className="text-[#0d1520] font-mono">{formatExactMoney(25000, currency)}</strong>.
                  Full vehicle purchase balance is settled directly with the dealership via cash or finance.
                </p>
                <select
                  value={reserveMethod}
                  onChange={(e) => setReserveMethod(e.target.value as any)}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 bg-white"
                >
                  <option value="upi">UPI (Razorpay Sandbox)</option>
                  <option value="card">Credit / Debit Card (Razorpay Sandbox)</option>
                  <option value="netbanking">Net Banking (Razorpay Sandbox)</option>
                  <option value="cash_at_dealer">Cash Payment at Dealership</option>
                  <option value="finance">Loan / Finance Application</option>
                </select>
                <textarea
                  rows={2}
                  placeholder="Optional preferred delivery date or note"
                  value={reserveNotes}
                  onChange={(e) => setReserveNotes(e.target.value)}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2"
                />
                <button
                  type="submit"
                  disabled={submitting || vehicle.stockStatus === 'sold'}
                  className="w-full py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Recording...' : user ? 'Submit Reservation Request' : 'Sign In to Reserve'}
                </button>
              </form>
            )}
          </div>

          {/* Dealer Card */}
          <div className="surface-card rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#526072] inline-flex items-center gap-1">
                  {dealer.verificationStatus === 'approved' ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1e5eff]" />
                      <span className="text-[#1e5eff] font-medium">Verified Dealer</span>
                    </>
                  ) : (
                    <span>Status: {dealer.verificationStatus}</span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'dealer', id: dealer.id })}
                  className="font-display font-bold text-base text-[#0d1520] hover:text-[#1e5eff] block text-left mt-0.5"
                >
                  {dealer.companyName}
                </button>
              </div>
              <span className="font-mono text-xs font-semibold text-[#0d1520]">★ {dealer.rating}</span>
            </div>
            <p className="text-xs text-[#526072] flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{dealer.businessAddress}, {dealer.city}, {dealer.state}</span>
            </p>
            <p className="text-xs text-[#526072]">{dealer.hours} · {dealer.phone}</p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#e2e6ec] text-xs font-medium text-[#0d1520] hover:bg-[#f7f8fa]"
            >
              Open in Google Maps
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
};
