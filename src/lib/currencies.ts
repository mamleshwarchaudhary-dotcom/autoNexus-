export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  rateFromInr: number; // Approximate indicative reference rate
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rateFromInr: 1 },
  { code: 'USD', symbol: '$', name: 'US Dollar', rateFromInr: 0.0119 },
  { code: 'EUR', symbol: '€', name: 'Euro', rateFromInr: 0.011 },
  { code: 'GBP', symbol: '£', name: 'British Pound', rateFromInr: 0.0094 },
  { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', rateFromInr: 0.0437 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rateFromInr: 0.016 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateFromInr: 1.81 },
];

export const CURRENCY_MAP: Record<string, CurrencyInfo> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c]),
);

export function convertFromInr(amountInr: number, currencyCode: string): number {
  const info = CURRENCY_MAP[currencyCode] || CURRENCY_MAP['INR'];
  return amountInr * info.rateFromInr;
}

export function formatMoneyFromInr(amountInr: number, currencyCode = 'INR'): string {
  const info = CURRENCY_MAP[currencyCode] || CURRENCY_MAP['INR'];
  const converted = amountInr * info.rateFromInr;
  if (info.code === 'INR') {
    if (amountInr >= 10000000) {
      return `₹${(amountInr / 10000000).toFixed(2)} Cr`;
    }
    if (amountInr >= 100000) {
      return `₹${(amountInr / 100000).toFixed(2)} L`;
    }
    return `₹${Math.round(amountInr).toLocaleString('en-IN')}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: info.code,
    maximumFractionDigits: info.code === 'JPY' ? 0 : 0,
  }).format(converted);
}

export function formatExactMoney(amountInr: number, currencyCode = 'INR'): string {
  const info = CURRENCY_MAP[currencyCode] || CURRENCY_MAP['INR'];
  const converted = amountInr * info.rateFromInr;
  return new Intl.NumberFormat(info.code === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency: info.code,
    maximumFractionDigits: 0,
  }).format(converted);
}

export const PROMOTION_PACKAGES = [
  {
    id: 'starter_search',
    name: 'Search Spotlight',
    placement: 'search_sponsored',
    durationDays: 7,
    priceInr: 4999,
    description: 'Priority Sponsored placement across matching brand and city searches.',
  },
  {
    id: 'featured_home',
    name: 'Homepage Showcase',
    placement: 'homepage_featured',
    durationDays: 14,
    priceInr: 12999,
    description: 'Featured placement on the autoNexus homepage plus Sponsored search visibility.',
  },
  {
    id: 'dealer_dominance',
    name: 'Dealership Campaign',
    placement: 'dealer_spotlight',
    durationDays: 30,
    priceInr: 24999,
    description: 'Full-month featured dealership card, homepage spotlight, and analytics tracking.',
  },
] as const;
