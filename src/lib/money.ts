export const CURRENCIES = [
  { code: 'INR', name: 'Indian rupee' },
  { code: 'USD', name: 'US dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British pound' },
  { code: 'JPY', name: 'Japanese yen' },
  { code: 'AED', name: 'UAE dirham' },
  { code: 'SGD', name: 'Singapore dollar' },
  { code: 'AUD', name: 'Australian dollar' },
  { code: 'CAD', name: 'Canadian dollar' },
] as const;

const cache = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, compact: boolean) {
  const key = `${currency}:${compact}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...(compact ? { notation: 'compact' as const, minimumFractionDigits: 0, maximumFractionDigits: 1 } : {}),
    });
    cache.set(key, f);
  }
  return f;
}

export const formatMoney = (value: number, currency: string, compact = false) =>
  `${value < 0 ? '-' : ''}${formatter(currency, compact).format(Math.abs(value))}`;

/** Profit and loss always carry a sign. Exactly zero has none. */
export function formatSignedMoney(value: number, currency: string, compact = false) {
  const body = formatter(currency, compact).format(Math.abs(value));
  return value > 0 ? `+${body}` : value < 0 ? `-${body}` : body;
}

const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 8 });
export const formatNumber = (value: number) => plain.format(value);

export const formatPercent = (ratio: number | null) => (ratio === null ? '–' : `${Math.round(ratio * 100)}%`);
