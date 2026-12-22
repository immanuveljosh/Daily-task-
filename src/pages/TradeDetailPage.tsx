import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { SideBadge, useDeleteTrade } from '@/components/trades/TradeBits';
import { TradeSummary } from '@/components/trades/TradeSummary';
import { Button, buttonClass } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader } from '@/components/ui/misc';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { formatLongDate } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { api } from '@/services';

export default function TradeDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: trade, error, reload } = useAsync(() => api.trades.get(id), [id]);
  const remove = useDeleteTrade(() => navigate('/journal', { replace: true }));

  const back = (
    <Link to="/journal" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden />
      Journal
    </Link>
  );
  if (error) {
    return (
      <>
        {back}
        <ErrorState error={error} onRetry={reload} />
      </>
    );
  }
  if (!trade) return <Skeleton heights={[56, 200, 200]} />;

  const price = (n: number | null) => (n === null ? '–' : formatNumber(n));
  const facts: [string, ReactNode][] = [
    ['Quantity', formatNumber(trade.quantity)],
    ['Entry price', price(trade.entryPrice)],
    ['Exit price', price(trade.exitPrice)],
    ['Stop loss', price(trade.stopLoss)],
    ['Target', price(trade.target)],
    ['Strategy', trade.strategy || '–'],
    ['Emotion', trade.emotion ?? '–'],
  ];

  return (
    <>
      {back}
      <PageHeader title={trade.symbol} note={`${formatLongDate(trade.date)}, ${trade.time}`}>
        <Link to={`/trades/${trade.id}/edit`} className={buttonClass('secondary')}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </Link>
        <Button variant="secondary" onClick={() => remove.ask(trade)}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <SideBadge side={trade.side} />
        <Badge>{trade.status === 'open' ? 'Open' : 'Closed'}</Badge>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="order-2 space-y-4 lg:order-1">
          <Card className="p-4 sm:p-5">
            <h2 className="sr-only">Details</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-4">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="mt-0.5 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {trade.notes && (
            <Card>
              <CardHeader title="Notes" />
              <p className="whitespace-pre-wrap break-words p-4 text-sm sm:px-5">{trade.notes}</p>
            </Card>
          )}
          {trade.screenshot && (
            <Card>
              <CardHeader title="Screenshot" />
              <div className="p-4 sm:p-5">
                <img src={trade.screenshot} alt={`Chart for ${trade.symbol}`} className="max-w-full rounded-lg border" />
              </div>
            </Card>
          )}
        </div>
        <div className="order-1 lg:order-2">
          <TradeSummary {...trade} />
        </div>
      </div>
      {remove.dialog}
    </>
  );
}
