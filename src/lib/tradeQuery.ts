import type { Trade, TradeSymbol } from '@/types';
import { calcPnl, calcRiskReward, tradeResult, type TradeResult } from './trade';

export interface TradeFilters {
  search?: string;
  from?: string;
  to?: string;
  symbol?: TradeSymbol;
  strategy?: string;
  result?: TradeResult;
}

export const SORT_KEYS = ['date', 'symbol', 'side', 'quantity', 'strategy', 'riskReward', 'pnl'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export interface TradeSort {
  key: SortKey;
  dir: 'asc' | 'desc';
}

export function filterTrades(trades: Trade[], f: TradeFilters): Trade[] {
  const search = f.search?.trim().toLowerCase();
  return trades.filter(
    (t) =>
      (!search || [t.symbol, t.strategy, t.notes, t.emotion ?? ''].some((v) => v.toLowerCase().includes(search))) &&
      (!f.from || t.date >= f.from) &&
      (!f.to || t.date <= f.to) &&
      (!f.symbol || t.symbol === f.symbol) &&
      (!f.strategy || t.strategy === f.strategy) &&
      (!f.result || tradeResult(t) === f.result),
  );
}

const sortValue: Record<SortKey, (t: Trade) => string | number | null> = {
  date: (t) => `${t.date} ${t.time} ${t.createdAt}`,
  symbol: (t) => t.symbol,
  side: (t) => t.side,
  quantity: (t) => t.quantity,
  strategy: (t) => t.strategy || null,
  riskReward: calcRiskReward,
  pnl: calcPnl,
};

/** Missing values always sort last. Ties fall back to newest first. */
export function sortTrades(trades: Trade[], { key, dir }: TradeSort): Trade[] {
  const value = sortValue[key];
  const sign = dir === 'asc' ? 1 : -1;
  return [...trades].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    let order = 0;
    if (x === null || y === null) order = x === y ? 0 : x === null ? 1 : -1;
    else if (typeof x === 'number' && typeof y === 'number') order = (x - y) * sign;
    else order = String(x).localeCompare(String(y)) * sign;
    return order || String(sortValue.date(b)).localeCompare(String(sortValue.date(a)));
  });
}
