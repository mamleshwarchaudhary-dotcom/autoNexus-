import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, AlertCircle, Smartphone, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { AppPage } from '../types.ts';

interface InfoNavProps {
  onNavigate: (page: AppPage) => void;
}

export const AboutPage: React.FC<InfoNavProps> = ({ onNavigate }) => (
  <div className="max-w-[960px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
    <div className="pb-6 border-b border-black/10">
      <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
        About autoNexus
      </p>
      <h1 className="text-3xl font-semibold text-[#0d1520] tracking-tight">
        Every Drive Begins With The Right Connection.
      </h1>
      <p className="text-base text-[#5c6876] mt-3 leading-relaxed max-w-2xl">
        autoNexus connects car buyers with verified dealerships through transparent pricing, structured specification comparisons, interactive 3D inspection, and accountable verification workflows.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="surface-card p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[#0d1520]">Verification Before Trust</h2>
        <p className="text-sm text-[#5c6876] leading-relaxed">
          No dealership receives a Verified Dealer badge automatically. GSTIN format validation, supporting document uploads, and administrator review are mandatory before approval.
        </p>
      </div>
      <div className="surface-card p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[#0d1520]">Shared Web &amp; Mobile Platform</h2>
        <p className="text-sm text-[#5c6876] leading-relaxed">
          Buyers and dealerships share the same PostgreSQL inventory, enquiry threads, wishlist, and reservation records across desktop browsers and installable mobile PWA clients.
        </p>
      </div>
      <div className="surface-card p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[#0d1520]">Clear Commercial Labels</h2>
        <p className="text-sm text-[#5c6876] leading-relaxed">
          Sponsored listings, demonstration showroom records, indicative currency conversions, and sandbox payment modes are explicitly labelled across every view.
        </p>
      </div>
    </div>

    <div className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-[#0d1520]">Ready to explore or list your showroom?</h2>
        <p className="text-sm text-[#5c6876] mt-1">Browse current listings or submit a dealership verification application.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'explore' })}
          className="px-4 py-2.5 bg-[#0d1520] text-white text-sm font-medium rounded-lg hover:bg-[#1a2738]"
        >
          Browse Vehicles
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'login', tab: 'dealer_register' })}
          className="px-4 py-2.5 border border-black/15 text-[#0d1520] text-sm font-medium rounded-lg hover:bg-[#f4f6f8]"
        >
          Register Dealership
        </button>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [subject, setSubject] = useState('');
  const [targetType, setTargetType] = useState<'platform' | 'dealer' | 'listing'>('platform');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSubmitted(false);
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({ subject, description, targetType }),
      });
      setSubmitted(true);
      setSubject('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 md:px-6 py-8 md:py-12">
      <div className="pb-6 border-b border-black/10">
        <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
          Support &amp; Reporting
        </p>
        <h1 className="text-3xl font-semibold text-[#0d1520] tracking-tight">Contact Us</h1>
        <p className="text-sm text-[#5c6876] mt-1">
          Send a support request, dealership inquiry, or report a listing concern directly to the moderation queue.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6">
        <form onSubmit={(e) => void handleSubmit(e)} className="md:col-span-8 surface-card p-6 space-y-4">
          <div>
            <label htmlFor="contact-type" className="block text-xs font-medium text-[#334155] mb-1.5">
              Category
            </label>
            <select
              id="contact-type"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as 'platform' | 'dealer' | 'listing')}
              className="w-full px-3 py-2.5 border border-black/15 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0b5fff]"
            >
              <option value="platform">Platform Support &amp; Feedback</option>
              <option value="dealer">Report a Dealership Issue</option>
              <option value="listing">Report a Vehicle Listing</option>
            </select>
          </div>

          <div>
            <label htmlFor="contact-subject" className="block text-xs font-medium text-[#334155] mb-1.5">
              Subject
            </label>
            <input
              id="contact-subject"
              type="text"
              required
              minLength={4}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your request"
              className="w-full px-3 py-2.5 border border-black/15 rounded-lg text-sm focus:outline-none focus:border-[#0b5fff]"
            />
          </div>

          <div>
            <label htmlFor="contact-desc" className="block text-xs font-medium text-[#334155] mb-1.5">
              Details
            </label>
            <textarea
              id="contact-desc"
              required
              minLength={10}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include vehicle model, dealer name, or reference ID if applicable..."
              className="w-full px-3 py-2.5 border border-black/15 rounded-lg text-sm focus:outline-none focus:border-[#0b5fff]"
            />
          </div>

          {submitted && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Message logged in the administrator review queue.
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 bg-[#0d1520] text-white text-sm font-medium rounded-lg hover:bg-[#1a2738] disabled:opacity-40"
          >
            {submitting ? 'Submitting...' : 'Submit Message'}
          </button>
        </form>

        <div className="md:col-span-4 space-y-4">
          <div className="surface-card p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[#0d1520]">Verification Desk</h2>
            <p className="text-sm text-[#5c6876] leading-relaxed">
              Dealership onboarding documents are reviewed by administrators inside the autoNexus Admin Console.
            </p>
          </div>
          <div className="surface-card p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[#0d1520]">Demo Environment</h2>
            <p className="text-sm text-[#5c6876] leading-relaxed">
              Submissions made here persist to the database so administrators can triage them under Complaints &amp; Reports.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpPage: React.FC<InfoNavProps> = ({ onNavigate }) => {
  const faqs = [
    {
      q: 'How does dealership verification work?',
      a: 'Dealers submit company details, GSTIN, address, and verification documents. Administrators review the application before enabling the Verified Dealer badge. Pending dealers never show as verified.',
    },
    {
      q: 'Why do some vehicles have an interactive 3D model and others a photo gallery?',
      a: 'Listings flagged with 3D support load an interactive Three.js vehicle viewer with orbit rotation, camera presets, interior view, and finish colors. Listings without a 3D asset display a high-resolution photo gallery with a clear note.',
    },
    {
      q: 'Are RTO lookups live government records?',
      a: 'Only when authorized government RTO API credentials are configured server-side. Without them, the lookup strictly validates format and decodes state/RTO district codes without exposing private owner data or fabricating records.',
    },
    {
      q: 'How are online payments processed?',
      a: 'Platform deposits and dealer promotion packages integrate with Razorpay (and sandbox mode when live keys are absent). Full vehicle balances and financing are settled directly with the dealership.',
    },
  ];

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
      <div className="pb-6 border-b border-black/10">
        <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
          Documentation &amp; FAQ
        </p>
        <h1 className="text-3xl font-semibold text-[#0d1520] tracking-tight">Help Centre</h1>
      </div>

      <div className="surface-card divide-y divide-black/10">
        {faqs.map((item) => (
          <div key={item.q} className="p-5 md:p-6">
            <h2 className="text-base font-semibold text-[#0d1520]">{item.q}</h2>
            <p className="text-sm text-[#5c6876] mt-1.5 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>

      <div className="surface-card p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#0d1520] font-semibold text-base">
          <Smartphone className="w-5 h-5 text-[#0b5fff]" />
          Mobile App &amp; Installable PWA
        </div>
        <p className="text-sm text-[#5c6876] leading-relaxed">
          autoNexus ships as a responsive web platform and installable Progressive Web App (PWA) sharing the exact same backend, database, and authentication. It is not currently published as a native Google Play or Apple App Store binary; mobile users can add it directly to their home screen from the footer prompt. For future native store packaging, the built <code className="font-mono text-xs bg-[#f1f5f9] px-1.5 py-0.5 rounded">dist/</code> bundle can be wrapped with Capacitor (<code className="font-mono text-xs bg-[#f1f5f9] px-1.5 py-0.5 rounded">cap add android</code> / <code className="font-mono text-xs bg-[#f1f5f9] px-1.5 py-0.5 rounded">cap add ios</code>).
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'contact' })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0b5fff] hover:underline"
        >
          Contact Support <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const PrivacyPage: React.FC = () => (
  <div className="max-w-[840px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
    <div className="pb-6 border-b border-black/10">
      <div className="flex items-center gap-2 text-[#0b5fff] text-xs font-medium uppercase tracking-wider mb-1">
        <ShieldCheck className="w-4 h-4" /> Legal
      </div>
      <h1 className="text-3xl font-semibold text-[#0d1520] tracking-tight">Privacy Policy</h1>
    </div>
    <div className="surface-card p-6 space-y-4 text-sm text-[#334155] leading-relaxed">
      <p>
        <strong>Account &amp; Profile Data:</strong> Customer and dealership account records are stored in PostgreSQL. Passwords are hashed using scrypt with per-user salts, and session tokens use HttpOnly signed cookies or verified Firebase authentication tokens.
      </p>
      <p>
        <strong>Dealer Verification Documents:</strong> Document metadata submitted during dealership registration is visible solely to the owning dealer and platform administrators reviewing verification status.
      </p>
      <p>
        <strong>Payment Safety:</strong> Raw card numbers, CVVs, and bank PINs are never stored by autoNexus. Payment webhooks verify cryptographic HMAC-SHA256 signatures before recording settlement statuses.
      </p>
      <p>
        <strong>Vehicle Registration Privacy:</strong> RTO lookup endpoints never disclose private owner identity records or scrape unauthorized government portals.
      </p>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="max-w-[840px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
    <div className="pb-6 border-b border-black/10">
      <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">Legal</p>
      <h1 className="text-3xl font-semibold text-[#0d1520] tracking-tight">Terms &amp; Conditions</h1>
    </div>
    <div className="surface-card p-6 space-y-4 text-sm text-[#334155] leading-relaxed">
      <p>
        <strong>Pricing &amp; Inventory:</strong> Listed ex-showroom prices, indicative on-road estimates, and international currency conversions are informational. Final invoice pricing, registration fees, insurance, and financing terms are confirmed by the dealership.
      </p>
      <p>
        <strong>Demonstration Listings:</strong> Seeded dealerships and inventory records marked as Demo are fictional sample records provided to illustrate marketplace workflows.
      </p>
      <p>
        <strong>Sponsored Content:</strong> Paid dealership campaigns are always marked Sponsored. Promotional placement never grants or overrides administrator verification status.
      </p>
      <p>
        <strong>AI Advisor:</strong> Automated answers reference current platform records and should be verified directly with the dealership before making purchasing decisions.
      </p>
    </div>
  </div>
);
