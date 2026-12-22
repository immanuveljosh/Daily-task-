import { ChartColumn } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ChartCard, type TableColumn } from '@/components/charts/ChartCard';
import { DailyPnlChart, GroupPnlChart } from '@/components/charts/charts';
import { Pnl } from '@/components/trades/Pnl';
import { Button, buttonClass } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Card, PageHeader, Segmented } from '@/components/ui/misc';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/lib/cn';
import { addDays, formatDate } from '@/lib/date';
import { formatPercent } from '@/lib/money';
import { pnlByDay, pnlByGroup, type GroupPnl } from '@/lib/stats';
import { api } from '@/services';
import type { Trade } from '@/types';

type Preset = '7' | '30' | '90' | 'all';
const PRESETS: { value: Preset; label: string }[] = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'all', label: 'All' },
];

const groupColumns = (name: string): TableColumn<GroupPnl>[] => [
  { label: name, value: (r) => r.name },
  { label: 'Trades', value: (r) => r.trades, right: true },
  { label: 'Win rate', value: (r) => formatPercent(r.winRate), right: true },
  { label: 'Net P&L', value: (r) => <Pnl value={r.pnl} />, right: true },
];

export default function ReportsPage() {
  const today = useToday();
  const [preset, setPreset] = useState<Preset | null>('90');
  const [custom, setCustom] = useState({ from: '', to: '' });

  const from = preset === null ? custom.from : preset === 'all' ? '' : addDays(today, 1 - Number(preset));
  const to = preset === null ? custom.to : '';

  const { data: trades, error, loading, reload } = useAsync(
    () => api.trades.list({ from: from || undefined, to: to || undefined }),
    [from, to],
  );

  const setDate = (patch: Partial<typeof custom>) => {
    setCustom({ from, to, ...patch });
    setPreset(null);
  };

  return (
    <>
      <PageHeader title="Reports" note="Closed trades, after fees" />
      <Card className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3 p-3 sm:p-4">
        <Segmented label="Period" options={PRESETS} value={preset} onChange={setPreset} className="w-full sm:w-auto" />
        <Field label="From" className="flex-1 sm:flex-none">
          {(c) => <Input {...c} type="date" max={to || today} value={from} onChange={(e) => setDate({ from: e.target.value })} />}
        </Field>
        <Field label="To" className="flex-1 sm:flex-none">
          {(c) => (
            <Input {...c} type="date" min={from} max={today} value={to || today} onChange={(e) => setDate({ to: e.target.value })} />
          )}
        </Field>
      </Card>

      {error && !trades ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !trades ? (
        <Skeleton heights={[340, 260]} />
      ) : trades.length === 0 ? (
        <Card>
          <EmptyState
            icon={ChartColumn}
            title={preset === 'all' ? 'No trades yet' : 'No trades in this period'}
            action={
              preset === 'all' ? (
                <Link to="/trades/new" className={buttonClass()}>
                  Add entry
                </Link>
              ) : (
                <Button variant="secondary" onClick={() => setPreset('all')}>
                  Show all time
                </Button>
              )
            }
          >
            Reports fill in as you close trades.
          </EmptyState>
        </Card>
      ) : (
        <div className={cn('transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
          <ReportBody trades={trades} />
        </div>
      )}
    </>
  );
}

function ReportBody({ trades }: { trades: Trade[] }) {
  const days = pnlByDay(trades);
  const symbols = pnlByGroup(trades, (t) => t.symbol);
  const strategies = pnlByGroup(trades, (t) => t.strategy || 'No strategy');
  const none = 'No closed trades in this period.';

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ChartCard
        className="lg:col-span-2"
        title="P&L by day"
        rows={days}
        rowKey={(r) => r.date}
        empty={none}
        columns={[
          { label: 'Date', value: (r) => formatDate(r.date) },
          { label: 'Trades', value: (r) => r.trades, right: true },
          { label: 'Net P&L', value: (r) => <Pnl value={r.pnl} />, right: true },
        ]}
      >
        <DailyPnlChart data={days} />
      </ChartCard>
      <ChartCard title="P&L by symbol" rows={symbols} rowKey={(r) => r.name} empty={none} columns={groupColumns('Symbol')}>
        <GroupPnlChart data={symbols} />
      </ChartCard>
      <ChartCard
        title="P&L by strategy"
        rows={strategies}
        rowKey={(r) => r.name}
        empty={none}
        columns={groupColumns('Strategy')}
      >
        <GroupPnlChart data={strategies} />
      </ChartCard>
    </div>
  );
}
