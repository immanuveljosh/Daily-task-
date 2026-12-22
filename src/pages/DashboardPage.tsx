import { ListChecks, NotebookText, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ChartCard } from '@/components/charts/ChartCard';
import { EquityChart } from '@/components/charts/charts';
import { Pnl } from '@/components/trades/Pnl';
import { TradeList } from '@/components/trades/TradeBits';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader } from '@/components/ui/misc';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useUser } from '@/context/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { useFormat } from '@/hooks/useFormat';
import { useToday } from '@/hooks/useToday';
import { CHECKLIST_TIMEZONE, formatDate, formatLongDate, monthOf } from '@/lib/date';
import { formatPercent } from '@/lib/money';
import { calcScore, formatDailyScore, formatPeriodScore, inPeriod } from '@/lib/score';
import { equityCurve, summarise } from '@/lib/stats';
import { api } from '@/services';

export default function DashboardPage() {
  const user = useUser();
  const today = useToday();
  const checklistDay = useToday(CHECKLIST_TIMEZONE);
  const year = checklistDay.slice(0, 4);
  const { money, signed } = useFormat();
  const { data, error, reload } = useAsync(async () => {
    const [trades, checklists] = await Promise.all([
      api.trades.list(),
      api.checklists.list({ from: `${year}-01-01`, to: checklistDay }),
    ]);
    return { trades, checklists };
  }, [year, checklistDay]);

  const header = (
    <PageHeader title="Dashboard" note={`${user.name}, ${formatLongDate(today)}`}>
      <Link to="/trades/new" className={buttonClass()}>
        <Plus className="size-4" aria-hidden />
        Add entry
      </Link>
    </PageHeader>
  );
  if (error && !data) {
    return (
      <>
        {header}
        <ErrorState error={error} onRetry={reload} />
      </>
    );
  }
  if (!data) {
    return (
      <>
        {header}
        <Skeleton heights={[130, 110, 330]} />
      </>
    );
  }

  const { trades, checklists } = data;
  const stats = summarise(trades);
  const curve = equityCurve(trades);
  const large = Math.abs(stats.totalPnl) >= 100_000;
  const todayScore = calcScore(checklists.filter((c) => c.date === checklistDay));
  const scores = [
    ['Today', formatDailyScore(todayScore)],
    ['This month', formatPeriodScore(calcScore(inPeriod(checklists, monthOf(checklistDay))))],
    ['This year', formatPeriodScore(calcScore(inPeriod(checklists, year)))],
  ] as const;

  return (
    <>
      {header}
      <div className="space-y-4">
        <Card>
          <CardHeader
            title="Checklist score"
            action={
              <Link to="/score" className={buttonClass('ghost', 'sm', '-mr-2 -mt-1')}>
                View scores
              </Link>
            }
          />
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-4 pt-3 sm:px-5">
            <dl className="grid flex-1 gap-x-8 gap-y-3 sm:grid-cols-3">
              {scores.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 sm:block">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="whitespace-nowrap text-xl font-semibold tracking-tight">{value}</dd>
                </div>
              ))}
            </dl>
            <Link to="/checklist" className={buttonClass('secondary')}>
              <ListChecks className="size-4" aria-hidden />
              {todayScore.filledDays ? 'Edit today’s checklist' : 'Fill today’s checklist'}
            </Link>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <StatCard
            className="col-span-2 lg:col-span-1"
            label="Total P&L"
            value={<Pnl value={stats.totalPnl} compact={large} />}
            note={large ? `${signed(stats.totalPnl)} after fees` : 'Closed trades, after fees'}
          />
          <StatCard label="Win rate" value={formatPercent(stats.winRate)} note={`${stats.wins} won, ${stats.losses} lost`} />
          <StatCard label="Total trades" value={stats.totalTrades} note={`${stats.openTrades} open`} />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ChartCard
            title="Equity curve"
            note="Running total of net P&L"
            rows={curve}
            rowKey={(r) => r.date}
            empty="Close your first trade to start the curve."
            columns={[
              { label: 'Date', value: (r) => formatDate(r.date) },
              { label: 'Day P&L', value: (r) => <Pnl value={r.pnl} />, right: true },
              { label: 'Total', value: (r) => money(r.equity), right: true },
            ]}
          >
            <EquityChart data={curve} />
          </ChartCard>

          <Card className="min-w-0 overflow-hidden">
            <CardHeader
              title="Recent trades"
              action={
                trades.length > 0 && (
                  <Link to="/journal" className={buttonClass('ghost', 'sm', '-mr-2 -mt-1')}>
                    View all
                  </Link>
                )
              }
            />
            {trades.length ? (
              <div className="mt-2 border-t">
                <TradeList trades={trades.slice(0, 5)} showDate />
              </div>
            ) : (
              <EmptyState icon={NotebookText} title="No trades yet">
                Add your first entry to see your results here.
              </EmptyState>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
