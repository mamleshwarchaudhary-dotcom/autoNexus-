import React, { useEffect, useState } from 'react';
import { CreditCard, ShieldCheck, Globe2, Building2, ArrowRight, Info } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { SUPPORTED_CURRENCIES, formatExactMoney, PROMOTION_PACKAGES } from '../lib/currencies.ts';
import type { AppPage, AuthUser } from '../types.ts';

interface PaymentsPageProps {
  user: AuthUser | null;
  currency: string;
  onChangeCurrency: (curr: string) => void;
  onNavigate: (page: AppPage) => void;
}

interface PaymentConfig {
  gateway: string;
  mode: 'live' | 'test' | 'sandbox';
  keyConfigured: boolean;
  supportedMethods: string[];
}

interface PaymentRecord {
  id: number;
  purpose: string;
  amountInr: number;
  currency: string;
  paymentMethod: string;
  status: string;
  gatewayMode: string;
  referenceId?: string | null;
  createdAt: string;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  user,
  currency,
  onChangeCurrency,
  onNavigate,
}) => {
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [history, setHistory] = useState<PaymentRecord[]>([]);
  const [sampleInr, setSampleInr] = useState(25000);

  useEffect(() => {
    apiRequest<PaymentConfig>('/api/payments/config')
      .then((res) => setConfig(res))
      .catch(() => setConfig(null));
  }, []);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    const url =
      user.role === 'customer'
        ? '/api/customer/dashboard'
        : user.role === 'dealer'
          ? '/api/dealer/dashboard'
          : '/api/admin/overview';
    apiRequest<{ payments?: PaymentRecord[] }>(url)
      .then((res) => setHistory(res.payments || []))
      .catch(() => setHistory([]));
  }, [user]);

  return (
    <div className="max-w-[1120px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8">
      <div className="pb-6 border-b border-black/10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
            Billing &amp; Settlement Transparency
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold text-[#0d1520] tracking-tight">
            Payments &amp; Multi-Currency Reference
          </h1>
          <p className="text-sm text-[#5c6876] mt-1 max-w-2xl">
            How autoNexus handles reservation deposits, dealership promotion packages, and direct dealership purchase settlements.
          </p>
        </div>

        <div className="text-sm">
          <span className="text-[#5c6876]">Gateway Status: </span>
          <span className="font-semibold text-[#0d1520]">
            {config?.mode === 'live'
              ? 'Live Gateway Configured'
              : config?.mode === 'test'
                ? 'Razorpay Test Mode Active'
                : 'Sandbox / Local Mode'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="surface-card p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0d1520]">
            <CreditCard className="w-4 h-4 text-[#0b5fff]" />
            Platform Transactions
          </div>
          <p className="text-sm text-[#5c6876] leading-relaxed">
            Covers refundable booking deposits, showroom appointment holds, and dealer promotion packages processed via Razorpay (UPI, NetBanking, Cards).
          </p>
        </div>

        <div className="surface-card p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0d1520]">
            <Building2 className="w-4 h-4 text-[#0b5fff]" />
            Direct Dealer Settlement
          </div>
          <p className="text-sm text-[#5c6876] leading-relaxed">
            Full vehicle balances, cash payments, exchange adjustments, and auto finance agreements are settled directly with the verified dealership.
          </p>
        </div>

        <div className="surface-card p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0d1520]">
            <ShieldCheck className="w-4 h-4 text-[#0b5fff]" />
            Security Standards
          </div>
          <p className="text-sm text-[#5c6876] leading-relaxed">
            autoNexus never stores raw card numbers or CVV values. Webhook signatures are validated server-side with HMAC-SHA256 before marking transactions settled.
          </p>
        </div>
      </div>

      {config?.mode !== 'live' && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-[#f4f6f8] border border-black/10 text-sm text-[#334155]">
          <Info className="w-4 h-4 text-[#0b5fff] mt-0.5 shrink-0" />
          <p>
            {config?.mode === 'test' ? (
              <>
                <strong className="text-[#0d1520]">Test Mode active:</strong> Razorpay Test Mode credentials are configured server-side. Reservations and promotion packages open Razorpay&apos;s test checkout and verify signatures cryptographically without charging real money.
              </>
            ) : (
              <>
                <strong className="text-[#0d1520]">Sandbox disclosure:</strong> Razorpay keys are not configured in this environment. Bookings and promotion purchases are recorded as sandbox transactions in PostgreSQL so workflows can be tested safely without charging real funds.
              </>
            )}
          </p>
        </div>
      )}

      <div className="surface-card p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/10">
          <div className="flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-[#0b5fff]" />
            <h2 className="text-base font-semibold text-[#0d1520]">Multi-Currency Reference Converter</h2>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <label htmlFor="pay-amount-inr" className="text-[#5c6876]">Base Amount (INR):</label>
            <input
              id="pay-amount-inr"
              type="number"
              min={1000}
              step={1000}
              value={sampleInr}
              onChange={(e) => setSampleInr(Math.max(0, Number(e.target.value) || 0))}
              className="w-32 px-2.5 py-1.5 border border-black/15 rounded-md font-mono text-sm tabular-nums focus:outline-none focus:border-[#0b5fff]"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {SUPPORTED_CURRENCIES.map((curr) => {
            const active = currency === curr.code;
            return (
              <button
                key={curr.code}
                type="button"
                onClick={() => onChangeCurrency(curr.code)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  active
                    ? 'border-[#0b5fff] bg-[#f8faff]'
                    : 'border-black/10 hover:border-black/30 bg-white'
                }`}
              >
                <div className="text-xs text-[#5c6876]">{curr.code}</div>
                <div className="text-sm font-semibold text-[#0d1520] mt-0.5 tabular-nums">
                  {formatExactMoney(sampleInr, curr.code)}
                </div>
                <div className="text-[11px] text-[#7a8694] mt-0.5 truncate">{curr.name}</div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#7a8694] mt-3">
          Displayed international conversions use indicative reference rates. Underlying dealership pricing is denominated in INR unless settled otherwise with your showroom.
        </p>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-black/10">
          <h2 className="text-base font-semibold text-[#0d1520]">Dealer Promotion Packages</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-black/10">
          {PROMOTION_PACKAGES.map((pkg) => (
            <div key={pkg.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-[#0b5fff] font-medium uppercase tracking-wider">
                  {pkg.durationDays} Days
                </p>
                <h3 className="text-lg font-semibold text-[#0d1520] mt-1">{pkg.name}</h3>
                <p className="text-2xl font-semibold text-[#0d1520] mt-2 tabular-nums">
                  {formatExactMoney(pkg.priceInr, currency)}
                </p>
                <p className="text-sm text-[#5c6876] mt-2 leading-relaxed">{pkg.description}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    user?.role === 'dealer'
                      ? { name: 'dealer_dashboard', tab: 'promotions' }
                      : { name: 'login', tab: 'dealer_register' },
                  )
                }
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0b5fff] hover:underline"
              >
                {user?.role === 'dealer' ? 'Launch in Dealer Dashboard' : 'Register as Dealer'}{' '}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0d1520]">
            {user ? 'Your Transaction Ledger' : 'Transaction History'}
          </h2>
          {!user && (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'login', tab: 'login' })}
              className="text-sm text-[#0b5fff] font-medium hover:underline"
            >
              Sign in to view history
            </button>
          )}
        </div>
        {!user ? (
          <div className="p-6 text-sm text-[#5c6876]">
            Sign in as a customer, dealer, or administrator to review reservation deposits, promotion payments, and settlement references.
          </div>
        ) : history.length === 0 ? (
          <div className="p-6 text-sm text-[#5c6876]">No payment records yet for this account.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f8fafc] text-left text-xs text-[#5c6876] border-b border-black/10">
                <tr>
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Purpose</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Mode</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {history.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f8fafc]/60">
                    <td className="px-5 py-3 font-mono text-xs text-[#334155]">
                      {row.referenceId || `ANX-${row.id}`}
                    </td>
                    <td className="px-5 py-3 text-[#0d1520] capitalize">
                      {row.purpose.replaceAll('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-[#5c6876] capitalize">
                      {row.paymentMethod.replaceAll('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-[#5c6876] capitalize">
                      {row.gatewayMode.replaceAll('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-[#0d1520] capitalize">{row.status}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-[#0d1520]">
                      {formatExactMoney(row.amountInr, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
