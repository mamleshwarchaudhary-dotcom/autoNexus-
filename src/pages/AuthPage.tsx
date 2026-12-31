import React, { useState } from 'react';
import { ShieldCheck, Building2, UserCheck, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { AuthUser } from '../types.ts';

interface AuthPageProps {
  initialTab?: 'login' | 'customer_register' | 'dealer_register' | 'forgot';
  onAuthSuccess: (user: AuthUser, welcomeMessage?: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialTab = 'login', onAuthSuccess }) => {
  const [tab, setTab] = useState<'login' | 'customer_register' | 'dealer_register' | 'forgot'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');

  const [custForm, setCustForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    location: '',
    referralCode: '',
  });

  const [dealerForm, setDealerForm] = useState({
    companyName: '',
    ownerName: '',
    businessEmail: '',
    phone: '',
    password: '',
    gstin: '',
    businessAddress: '',
    city: '',
    state: '',
    bankName: '',
    bankAccountLast4: '',
    bankIfsc: '',
  });
  const [dealerDocs, setDealerDocs] = useState<
    Array<{ docType: 'gst_certificate' | 'identity_proof' | 'business_license'; fileName: string; fileSize: number; mimeType: string }>
  >([]);

  const handleFileAttach = (
    docType: 'gst_certificate' | 'identity_proof' | 'business_license',
    file: File | undefined,
  ) => {
    if (!file) return;
    setDealerDocs((prev) => [
      ...prev.filter((d) => d.docType !== docType),
      { docType, fileName: file.name, fileSize: file.size, mimeType: file.type || 'application/pdf' },
    ]);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ user: AuthUser; welcomeMessage?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      onAuthSuccess(res.user, res.welcomeMessage);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await apiRequest<{ user: AuthUser; welcomeMessage?: string }>('/api/auth/firebase', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      onAuthSuccess(res.user, res.welcomeMessage);
    } catch (err: any) {
      setError(err.message || 'Google sign-in was cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (account: 'customer' | 'dealer_verified' | 'dealer_pending' | 'admin') => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ user: AuthUser; welcomeMessage?: string }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ account }),
      });
      onAuthSuccess(res.user, res.welcomeMessage);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ user: AuthUser; welcomeMessage?: string }>('/api/auth/register/customer', {
        method: 'POST',
        body: JSON.stringify(custForm),
      });
      onAuthSuccess(res.user, res.welcomeMessage);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDealerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ user: AuthUser; message: string }>('/api/auth/register/dealer', {
        method: 'POST',
        body: JSON.stringify({ ...dealerForm, documents: dealerDocs }),
      });
      onAuthSuccess(res.user, res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setInfo(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 md:px-6 py-10 md:py-16 space-y-8">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#0d1520]">
          {tab === 'login'
            ? 'Sign In to autoNexus'
            : tab === 'customer_register'
              ? 'Customer Registration'
              : tab === 'dealer_register'
                ? 'Dealership Registration'
                : 'Reset Your Password'}
        </h1>
        <p className="text-sm text-[#526072]">
          Separate registration and role-based access for car buyers, dealerships, and platform administrators.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap justify-center gap-1 p-1 bg-[#eef0f3] rounded-xl max-w-fit mx-auto text-xs font-medium">
        {[
          { id: 'login', label: 'Sign In' },
          { id: 'customer_register', label: 'Customer Sign Up' },
          { id: 'dealer_register', label: 'Dealer Registration' },
          { id: 'forgot', label: 'Forgot Password' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id as any);
              setError('');
              setInfo('');
            }}
            className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#0d1520] shadow-xs' : 'text-[#526072] hover:text-[#0d1520]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="surface-card rounded-xl p-6 md:p-8 max-w-2xl mx-auto space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {info && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {tab === 'login' && (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#526072] mb-1">Email address</label>
                <input
                  required
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526072] mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff] transition-colors disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="relative text-center text-xs text-[#526072]">
              <span className="bg-white px-3 relative z-10">or continue with</span>
              <div className="border-t border-[#e2e6ec] absolute inset-x-0 top-1/2" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-lg border border-[#e2e6ec] bg-white text-[#0d1520] text-sm font-medium hover:bg-[#f7f8fa] transition-colors"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {tab === 'customer_register' && (
          <form onSubmit={handleCustomerRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#526072] mb-1">Full Name</label>
              <input required value={custForm.fullName} onChange={(e) => setCustForm({ ...custForm, fullName: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Email Address</label>
              <input required type="email" value={custForm.email} onChange={(e) => setCustForm({ ...custForm, email: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Mobile Number</label>
              <input required type="tel" value={custForm.phone} onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">City / Location</label>
              <input required value={custForm.location} onChange={(e) => setCustForm({ ...custForm, location: e.target.value })} placeholder="e.g. Mumbai, Maharashtra" className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Password (min 8 chars)</label>
              <input required minLength={8} type="password" value={custForm.password} onChange={(e) => setCustForm({ ...custForm, password: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#526072] mb-1">Referral Code (Optional)</label>
              <input value={custForm.referralCode} onChange={(e) => setCustForm({ ...custForm, referralCode: e.target.value })} placeholder="e.g. ANX-AARV-DEMO01" className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 font-mono uppercase" />
            </div>
            <button type="submit" disabled={loading} className="sm:col-span-2 py-2.5 rounded-lg bg-[#1e5eff] text-white font-semibold hover:bg-[#1449d6] transition-colors">
              {loading ? 'Creating account...' : 'Create Customer Account'}
            </button>
          </form>
        )}

        {tab === 'dealer_register' && (
          <form onSubmit={handleDealerRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="sm:col-span-2 p-3 rounded-lg bg-[#f7f8fa] border border-[#e2e6ec] text-xs text-[#526072]">
              New dealership applications start with <strong>Pending Verification</strong>. The Verified Dealer badge is only awarded after document review and administrator approval.
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Dealership / Company Name</label>
              <input required value={dealerForm.companyName} onChange={(e) => setDealerForm({ ...dealerForm, companyName: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Owner Full Name</label>
              <input required value={dealerForm.ownerName} onChange={(e) => setDealerForm({ ...dealerForm, ownerName: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Business Email</label>
              <input required type="email" value={dealerForm.businessEmail} onChange={(e) => setDealerForm({ ...dealerForm, businessEmail: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Mobile Number</label>
              <input required value={dealerForm.phone} onChange={(e) => setDealerForm({ ...dealerForm, phone: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">GSTIN (15-character format validated)</label>
              <input required value={dealerForm.gstin} onChange={(e) => setDealerForm({ ...dealerForm, gstin: e.target.value })} placeholder="27AAACW1234F1Z5" className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2 font-mono uppercase" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Password (min 8 chars)</label>
              <input required minLength={8} type="password" value={dealerForm.password} onChange={(e) => setDealerForm({ ...dealerForm, password: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#526072] mb-1">Showroom Address</label>
              <input required value={dealerForm.businessAddress} onChange={(e) => setDealerForm({ ...dealerForm, businessAddress: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">City</label>
              <input required value={dealerForm.city} onChange={(e) => setDealerForm({ ...dealerForm, city: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">State</label>
              <input required value={dealerForm.state} onChange={(e) => setDealerForm({ ...dealerForm, state: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Bank Name (optional)</label>
              <input value={dealerForm.bankName} onChange={(e) => setDealerForm({ ...dealerForm, bankName: e.target.value })} className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526072] mb-1">Account Last 4 Digits / IFSC</label>
              <div className="grid grid-cols-2 gap-2">
                <input maxLength={4} placeholder="4821" value={dealerForm.bankAccountLast4} onChange={(e) => setDealerForm({ ...dealerForm, bankAccountLast4: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-2 py-2 font-mono" />
                <input placeholder="IFSC" value={dealerForm.bankIfsc} onChange={(e) => setDealerForm({ ...dealerForm, bankIfsc: e.target.value })} className="border border-[#e2e6ec] rounded-lg px-2 py-2 font-mono uppercase" />
              </div>
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#eef0f3]">
              <label className="border border-dashed border-[#cbd2dc] rounded-lg p-3 text-xs text-[#526072] cursor-pointer hover:border-[#1e5eff]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0d1520]">
                  <Upload className="w-3.5 h-3.5" /> GST Certificate (PDF/JPG)
                </span>
                <span className="block mt-1 truncate">
                  {dealerDocs.find((d) => d.docType === 'gst_certificate')?.fileName || 'Attach file metadata'}
                </span>
                <input type="file" className="hidden" onChange={(e) => handleFileAttach('gst_certificate', e.target.files?.[0])} />
              </label>
              <label className="border border-dashed border-[#cbd2dc] rounded-lg p-3 text-xs text-[#526072] cursor-pointer hover:border-[#1e5eff]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0d1520]">
                  <Upload className="w-3.5 h-3.5" /> Owner Identity Proof
                </span>
                <span className="block mt-1 truncate">
                  {dealerDocs.find((d) => d.docType === 'identity_proof')?.fileName || 'Attach file metadata'}
                </span>
                <input type="file" className="hidden" onChange={(e) => handleFileAttach('identity_proof', e.target.files?.[0])} />
              </label>
            </div>

            <button type="submit" disabled={loading} className="sm:col-span-2 py-2.5 rounded-lg bg-[#0d1520] text-white font-semibold hover:bg-[#1e5eff] transition-colors">
              {loading ? 'Submitting application...' : 'Submit Dealership Application'}
            </button>
          </form>
        )}

        {tab === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4 text-sm">
            <input
              required
              type="email"
              placeholder="Registered email address"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="w-full border border-[#e2e6ec] rounded-lg px-3 py-2.5"
            />
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-[#0d1520] text-white font-semibold hover:bg-[#1e5eff]">
              Request Password Reset
            </button>
          </form>
        )}
      </div>

      {/* Clearly Marked Demonstration Accounts */}
      <div className="max-w-2xl mx-auto space-y-3">
        <p className="text-xs text-center text-[#526072]">
          Demonstration Accounts (for exploring each role workflow immediately)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { id: 'customer', title: 'Customer', desc: 'Aarav Mehta (Demo)', icon: UserCheck },
            { id: 'dealer_verified', title: 'Verified Dealer', desc: 'Western Horizon (Demo)', icon: ShieldCheck },
            { id: 'dealer_pending', title: 'Pending Dealer', desc: 'Sahyadri Prime (Demo)', icon: Building2 },
            { id: 'admin', title: 'Administrator', desc: 'Ananya Verma (Demo)', icon: ShieldCheck },
          ].map((acct) => {
            const Icon = acct.icon;
            return (
              <button
                key={acct.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(acct.id as any)}
                className="surface-card surface-card-hover rounded-lg p-3.5 text-left"
              >
                <Icon className="w-4 h-4 text-[#1e5eff] mb-1.5" />
                <p className="text-xs font-semibold text-[#0d1520]">{acct.title}</p>
                <p className="text-[11px] text-[#526072] truncate">{acct.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
