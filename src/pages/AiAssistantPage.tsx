import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, AlertCircle, RotateCcw, ArrowRight, User, Building2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { AppPage, AuthUser } from '../types.ts';
import type { TranslationKey } from '../lib/i18n.ts';

interface AiAssistantPageProps {
  user: AuthUser | null;
  initialRole?: 'customer' | 'dealer';
  onNavigate: (page: AppPage) => void;
  t: (k: TranslationKey) => string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  createdAt?: string;
}

const CUSTOMER_PROMPTS = [
  'Suggest the best SUV or EV under ₹25 lakh currently in stock.',
  'Compare fuel efficiency and safety of available sedans.',
  'Which verified dealers have immediate showroom stock in Mumbai or Bengaluru?',
  'Explain on-road vs ex-showroom pricing and reservation fees.',
];

const DEALER_PROMPTS = [
  'Summarize my dealership sales performance and stock priorities.',
  'Which vehicle segments in the catalog are strongest for promotions?',
  'Write a crisp dealership reply to a buyer asking about test drives.',
  'How do Homepage Showcase vs Search Spotlight promotions compare?',
];

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  user,
  initialRole = 'customer',
  onNavigate,
  t,
}) => {
  const [role, setRole] = useState<'customer' | 'dealer'>(
    initialRole === 'dealer' || user?.role === 'dealer' ? initialRole : 'customer',
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const sessionKey = React.useMemo(() => {
    if (user) return `user-${user.id}`;
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem('anx_ai_session') : null;
    if (stored) return stored;
    const generated = `guest-${Math.random().toString(36).slice(2, 10)}`;
    if (typeof window !== 'undefined') window.localStorage.setItem('anx_ai_session', generated);
    return generated;
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    setError(null);
    apiRequest<{ history: Array<{ id: number; userMessage: string; assistantMessage: string; createdAt: string }> }>(
      `/api/ai/history?role=${encodeURIComponent(role)}&sessionKey=${encodeURIComponent(sessionKey)}`,
    )
      .then((res) => {
        if (!active) return;
        const expanded: ChatMessage[] = [];
        for (const row of res.history || []) {
          expanded.push({ id: `u-${row.id}`, sender: 'user', text: row.userMessage, createdAt: row.createdAt });
          expanded.push({ id: `a-${row.id}`, sender: 'assistant', text: row.assistantMessage, createdAt: row.createdAt });
        }
        setMessages(expanded);
      })
      .catch(() => {
        if (!active) return;
        setMessages([]);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [role, sessionKey]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || loading) return;
    setError(null);
    setInput('');
    const tempId = `local-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempId, sender: 'user', text: trimmed }]);
    setLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, role, sessionKey }),
      });
      setMessages((prev) => [
        ...prev,
        { id: `reply-${Date.now()}`, sender: 'assistant', text: res.reply },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the advisor right now.');
    } finally {
      setLoading(false);
    }
  };

  const prompts = role === 'dealer' ? DEALER_PROMPTS : CUSTOMER_PROMPTS;

  return (
    <div className="max-w-[1040px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-black/10">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#0b5fff] mb-1">
            Catalog-Grounded Advisor
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold text-[#0d1520] tracking-tight">
            {t('ai.title')}
          </h1>
          <p className="text-sm text-[#5c6876] mt-1 max-w-2xl">
            {t('ai.subtitle')}
          </p>
        </div>

        <div className="flex items-center border-b border-black/10 md:border-b-0 gap-5 text-sm">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`inline-flex items-center gap-1.5 pb-1.5 border-b-2 transition-colors ${
              role === 'customer'
                ? 'border-[#0b5fff] text-[#0d1520] font-semibold'
                : 'border-transparent text-[#5c6876] hover:text-[#0d1520]'
            }`}
          >
            <User className="w-4 h-4" />
            Buyer Mode
          </button>
          <button
            type="button"
            onClick={() => setRole('dealer')}
            className={`inline-flex items-center gap-1.5 pb-1.5 border-b-2 transition-colors ${
              role === 'dealer'
                ? 'border-[#0b5fff] text-[#0d1520] font-semibold'
                : 'border-transparent text-[#5c6876] hover:text-[#0d1520]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Dealer Mode
          </button>
        </div>
      </div>

      {role === 'dealer' && user?.role !== 'dealer' && (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#f1f5f9] border border-black/10 rounded-lg text-sm text-[#334155]">
          <span>
            Dealer Mode provides general dealership guidance to guests. Sign in with a dealer account to include your showroom&apos;s recorded sales figures.
          </span>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'login', tab: 'login' })}
            className="inline-flex items-center gap-1 text-[#0b5fff] font-medium whitespace-nowrap hover:underline"
          >
            Sign In <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="mt-6 surface-card overflow-hidden flex flex-col min-h-[500px]">
        <div className="flex-1 p-4 md:p-6 space-y-5 overflow-y-auto max-h-[540px] bg-white">
          {loadingHistory ? (
            <div className="py-12 text-center text-sm text-[#5c6876]">Loading conversation history...</div>
          ) : messages.length === 0 ? (
            <div className="py-6 space-y-6">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#0d1520] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#0d1520]">
                    {role === 'dealer' ? 'Dealer Operations Advisor' : 'Vehicle Buying Advisor'}
                  </h2>
                  <p className="text-sm text-[#5c6876] mt-1 leading-relaxed">
                    {role === 'dealer'
                      ? 'Ask about inventory positioning, promotion packages, buyer communication, or pricing strategy across the live catalog.'
                      : 'Ask me to shortlist vehicles by budget, compare engine and safety specs, check verified dealer availability, or clarify pricing.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left p-3.5 rounded-lg border border-black/10 hover:border-[#0b5fff] hover:bg-[#f8faff] transition-colors text-sm text-[#1e293b]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-[#0d1520] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.sender === 'user'
                      ? 'bg-[#0b5fff] text-white'
                      : 'bg-[#f4f6f8] text-[#0d1520] border border-black/5'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex gap-3 items-center text-sm text-[#5c6876]">
              <div className="w-8 h-8 rounded-lg bg-[#0d1520] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <span>Checking live catalog and drafting response...</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Unable to generate a response</p>
                <p className="mt-0.5 text-red-700">{error}</p>
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="border-t border-black/10 p-3 md:p-4 bg-[#f8fafc] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              role === 'dealer'
                ? 'Ask about pricing, inventory promotions, or buyer replies...'
                : t('ai.placeholder')
            }
            disabled={loading}
            className="flex-1 bg-white border border-black/15 rounded-lg px-3.5 py-2.5 text-sm text-[#0d1520] placeholder:text-[#7a8694] focus:outline-none focus:border-[#0b5fff]"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-medium hover:bg-[#1a2738] disabled:opacity-40 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{t('ai.send')}</span>
          </button>
        </form>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5c6876]">
        <span>
          Responses reference current database listings and verification statuses. Always confirm final on-road quotes with the dealership.
        </span>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'explore' })}
          className="inline-flex items-center gap-1 text-[#0b5fff] hover:underline font-medium"
        >
          Browse Marketplace <RotateCcw className="w-3 h-3 hidden" /> <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
