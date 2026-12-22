import type { DateString, Trade } from '@/types';
import { calcPnl } from './trade';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

export interface Summary {
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  totalPnl: number;
  /** `null` when nothing has closed yet. */
  winRate: number | null;
  averagePnl: number | null;
}

export function summarise(trades: Trade[]): Summary {
  const pnls = trades.map(calcPnl).filter((p): p is number => p !== null);
  const wins = pnls.filter((p) => p > 0).length;
  const totalPnl = cents(sum(pnls));
  return {
    totalTrades: trades.length,
    closedTrades: pnls.length,
    openTrades: trades.length - pnls.length,
    wins,
    losses: pnls.filter((p) => p < 0).length,
    totalPnl,
    winRate: pnls.length ? wins / pnls.length : null,
    averagePnl: pnls.length ? cents(totalPnl / pnls.length) : null,
  };
}

export interface DayPnl {
  date: DateString;
  pnl: number;
  trades: number;
}

export function pnlByDay(trades: Trade[]): DayPnl[] {
  const days = new Map<DateString, DayPnl>();
  for (const t of trades) {
    const pnl = calcPnl(t);
    if (pnl === null) continue;
    const day = days.get(t.date) ?? { date: t.date, pnl: 0, trades: 0 };
    day.pnl = cents(day.pnl + pnl);
    day.trades += 1;
    days.set(t.date, day);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface EquityPoint {
  date: DateString;
  equity: number;
  pnl: number;
}

/** Running total of daily P&L. */
export function equityCurve(trades: Trade[]): EquityPoint[] {
  let equity = 0;
  return pnlByDay(trades).map(({ date, pnl }) => {
    equity = cents(equity + pnl);
    return { date, equity, pnl };
  });
}

export interface GroupPnl {
  name: string;
  pnl: number;
  trades: number;
  winRate: number | null;
}

export function pnlByGroup(trades: Trade[], key: (t: Trade) => string): GroupPnl[] {
  const groups = new Map<string, Trade[]>();
  for (const t of trades) {
    if (calcPnl(t) === null) continue;
    const name = key(t);
    groups.set(name, [...(groups.get(name) ?? []), t]);
  }
  return [...groups]
    .map(([name, list]) => {
      const s = summarise(list);
      return { name, pnl: s.totalPnl, trades: s.closedTrades, winRate: s.winRate };
    })
    .sort((a, b) => b.pnl - a.pnl);
}
