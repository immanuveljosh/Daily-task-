import { useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/context/ToastContext';
import { formatDate, formatDayMonth } from '@/lib/date';
import { calcPnl, SIDE_LABELS } from '@/lib/trade';
import { api } from '@/services';
import type { Side, Trade } from '@/types';
import { Pnl } from './Pnl';

// Neutral on purpose: green and red are kept for profit and loss.
export const SideBadge = ({ side }: { side: Side }) => (
  <Badge tone={side === 'buy' ? 'brand' : 'neutral'}>{SIDE_LABELS[side]}</Badge>
);

export function TradePnl({ trade }: { trade: Trade }) {
  const pnl = calcPnl(trade);
  return pnl === null ? <Badge>Open</Badge> : <Pnl value={pnl} className="font-medium tabular-nums" />;
}

/** Short linked list used on the dashboard and calendar. */
export const TradeList = ({ trades, showDate }: { trades: Trade[]; showDate?: boolean }) => (
  <ul className="divide-y">
    {trades.map((t) => (
      <li key={t.id}>
        <Link
          to={`/trades/${t.id}`}
          className="flex min-h-15 items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunken/60 sm:px-5"
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate font-medium">{t.symbol}</span>
              <SideBadge side={t.side} />
            </span>
            <span className="mt-0.5 block truncate text-sm text-muted">
              {showDate ? `${formatDayMonth(t.date)}, ${t.time}` : t.time}
              {t.strategy && ` · ${t.strategy}`}
            </span>
          </span>
          <TradePnl trade={t} />
        </Link>
      </li>
    ))}
  </ul>
);

export function DeleteTradeDialog({
  trade,
  onClose,
  onDeleted,
}: {
  trade: Trade;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  return (
    <ConfirmDialog
      title="Delete this trade?"
      confirmLabel="Delete trade"
      onClose={onClose}
      onConfirm={async () => {
        await api.trades.remove(trade.id);
        toast('Trade deleted.');
        onDeleted();
      }}
    >
      {trade.symbol} on {formatDate(trade.date)} will be removed from your journal and reports. This cannot be undone.
    </ConfirmDialog>
  );
}

/** Opens a delete confirmation and runs `onDeleted` afterwards. */
export function useDeleteTrade(onDeleted: () => void) {
  const [trade, setTrade] = useState<Trade | null>(null);
  return {
    ask: setTrade,
    dialog: trade && <DeleteTradeDialog trade={trade} onClose={() => setTrade(null)} onDeleted={onDeleted} />,
  };
}
