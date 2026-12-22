import type { Side, Trade, TradeStatus } from '@/types';

export const SIDE_LABELS: Record<Side, string> = { buy: 'Buy', sell: 'Sell' };

export const STRATEGY_SUGGESTIONS = ['Breakout', 'Pullback', 'Opening range', 'VWAP reversal', 'Trend following', 'Swing'];

const direction = (side: Side) => (side === 'buy' ? 1 : -1);
const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round((n + Number.EPSILON) * f) / f;
};

interface PnlInput {
  side: Side;
  quantity: number;
  entryPrice: number;
  exitPrice: number | null;
  fees: number;
  status: TradeStatus;
}

/** Net profit after fees, or `null` while the trade is open. */
export function calcPnl(t: PnlInput): number | null {
  if (t.status !== 'closed' || t.exitPrice === null) return null;
  return round((t.exitPrice - t.entryPrice) * t.quantity * direction(t.side) - t.fees, 2);
}

interface PlanInput {
  side: Side;
  entryPrice: number;
  stopLoss: number | null;
}

/** Price distance from entry to stop. `null` if there is no stop or it is on the wrong side. */
function riskPerUnit(t: PlanInput): number | null {
  if (t.stopLoss === null) return null;
  const risk = (t.entryPrice - t.stopLoss) * direction(t.side);
  return risk > 0 ? risk : null;
}

/** Planned reward for each 1 of risk: 2.5 means 1:2.5. */
export function calcRiskReward(t: PlanInput & { target: number | null }): number | null {
  const risk = riskPerUnit(t);
  if (risk === null || t.target === null) return null;
  const reward = (t.target - t.entryPrice) * direction(t.side);
  return reward > 0 ? round(reward / risk, 2) : null;
}

/** Money lost if the stop is hit, before fees. */
export function calcRiskAmount(t: PlanInput & { quantity: number }): number | null {
  const risk = riskPerUnit(t);
  return risk === null ? null : round(risk * t.quantity, 2);
}

export const formatRiskReward = (rr: number | null) => (rr === null ? '–' : `1:${rr}`);

export type TradeResult = 'win' | 'loss' | 'breakeven' | 'open';

export function tradeResult(t: Trade): TradeResult {
  const pnl = calcPnl(t);
  if (pnl === null) return 'open';
  return pnl > 0 ? 'win' : pnl < 0 ? 'loss' : 'breakeven';
}
