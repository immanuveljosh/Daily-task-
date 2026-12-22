import type { ReactNode } from 'react';
import { Card } from '@/components/ui/misc';
import { useFormat } from '@/hooks/useFormat';
import { calcPnl, calcRiskAmount, calcRiskReward, formatRiskReward } from '@/lib/trade';
import type { Side, TradeStatus } from '@/types';
import { Pnl } from './Pnl';

interface Props {
  side: Side;
  status: TradeStatus;
  quantity: number | null;
  entryPrice: number | null;
  stopLoss: number | null;
  target: number | null;
  exitPrice: number | null;
  fees: number;
}

/** Live numbers. Works with a half-filled form as well as a saved trade. */
export function TradeSummary({ side, status, quantity, entryPrice, stopLoss, target, exitPrice, fees }: Props) {
  const { money } = useFormat();
  const priced = entryPrice !== null;
  const sized = priced && quantity !== null;
  const pnl = sized ? calcPnl({ side, status, quantity, entryPrice, exitPrice, fees }) : null;
  const risk = sized ? calcRiskAmount({ side, quantity, entryPrice, stopLoss }) : null;
  const rr = priced ? calcRiskReward({ side, entryPrice, stopLoss, target }) : null;

  const row = (label: string, value: ReactNode) => (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );

  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm text-muted">Net P&L</p>
      <p className="mt-0.5 break-words text-2xl font-semibold">
        {pnl !== null ? <Pnl value={pnl} /> : <span className="text-muted">{status === 'open' ? 'Open' : '–'}</span>}
      </p>
      <dl className="mt-3 divide-y border-t text-sm">
        {row('Risk:reward', formatRiskReward(rr))}
        {row('Amount at risk', risk === null ? '–' : money(risk))}
        {row('Position value', sized ? money(entryPrice * quantity) : '–')}
        {row('Fees', money(fees))}
      </dl>
    </Card>
  );
}
