import { ChevronLeft, ChevronRight, ListChecks, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { AnswerList } from '@/components/score/AnswerList';
import { Pnl, pnlColor } from '@/components/trades/Pnl';
import { TradeList } from '@/components/trades/TradeBits';
import { Button, buttonClass } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Card, PageHeader } from '@/components/ui/misc';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { useFormat } from '@/hooks/useFormat';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/lib/cn';
import { addMonths, formatLongDate, formatMonth, isDateString, monthOf } from '@/lib/date';
import { formatPercent } from '@/lib/money';
import { calcScore, formatDailyScore, formatPeriodScore } from '@/lib/score';
import { pnlByDay, summarise } from '@/lib/stats';
import { api } from '@/services';
import type { DailyChecklist, Trade } from '@/types';

export default function CalendarPage() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const { compactSigned, signed } = useFormat();

  const day = params.get('day');
  const asked = params.get('month') ?? '';
  const month = isDateString(`${asked}-01`) && asked <= monthOf(today) ? asked : monthOf(today);

  const { data, error, loading, reload } = useAsync(async () => {
    const range = { from: `${month}-01`, to: `${month}-31` };
    const [trades, checklists] = await Promise.all([api.trades.list(range), api.checklists.list(range)]);
    return { month, trades, checklists };
  }, [month]);

  const setMonth = (next: string) => setParams(next === monthOf(today) ? {} : { month: next }, { replace: true });
  const setDay = (next: string | null) => {
    const view = new URLSearchParams(params);
    if (next) view.set('day', next);
    else view.delete('day');
    setParams(view, { replace: true });
  };

  const current = data?.month === month ? data : undefined;
  const pnls = new Map(current ? pnlByDay(current.trades).map((d) => [d.date, d.pnl]) : []);
  const checklists = new Map(current?.checklists.map((c) => [c.date, c]));
  const stats = summarise(current?.trades ?? []);
  const open = day && isDateString(day) && monthOf(day) === month && day <= today ? day : null;

  return (
    <>
      <PageHeader title="Calendar">
        <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          <ChevronLeft className="size-5" aria-hidden />
        </Button>
        <span aria-live="polite" className="min-w-36 text-center font-medium">
          {formatMonth(month)}
        </span>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Next month"
          disabled={month >= monthOf(today)}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <ChevronRight className="size-5" aria-hidden />
        </Button>
      </PageHeader>

      {error && !current ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !current ? (
        <Skeleton heights={[56, 480]} />
      ) : (
        <div className={cn('space-y-4', loading && 'opacity-60')}>
          <Card className="px-4 py-3 text-sm sm:px-5">
            <dl className="flex flex-wrap gap-x-8 gap-y-2">
              {(
                [
                  ['Month P&L', <Pnl key="p" value={stats.totalPnl} />],
                  ['Trades', stats.totalTrades],
                  ['Win rate', formatPercent(stats.winRate)],
                  ['Checklist score', formatPeriodScore(calcScore(current.checklists))],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex gap-2">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <MonthCalendar
            month={month}
            today={today}
            caption={`${formatMonth(month)}: net P&L and checklist score per day`}
            onSelect={setDay}
            cell={(date) => {
              const pnl = pnls.get(date);
              const checklist = checklists.get(date);
              const score = checklist && calcScore([checklist]);
              return {
                label: [
                  pnl === undefined ? 'no closed trades' : `net P&L ${signed(pnl)}`,
                  score ? `checklist ${formatDailyScore(score)}` : 'checklist not filled',
                ].join(', '),
                tone: pnl ? (pnl > 0 ? 'bg-profit-soft' : 'bg-loss-soft') : undefined,
                content: (
                  <>
                    {pnl !== undefined && (
                      <span
                        className={cn(
                          'block whitespace-nowrap text-[0.6875rem] font-semibold leading-tight tracking-tight sm:text-sm',
                          pnlColor(pnl),
                        )}
                      >
                        {compactSigned(pnl)}
                      </span>
                    )}
                    {score && (
                      <span className="flex items-center gap-1 text-[0.6875rem] text-muted sm:text-xs">
                        <ListChecks className="hidden size-3 sm:block" aria-hidden />
                        {score.percent}%
                      </span>
                    )}
                  </>
                ),
              };
            }}
          />
          <p className="text-xs text-muted">Percentages are the checklist score of the day.</p>
        </div>
      )}

      {open && current && (
        <DayDialog
          date={open}
          trades={current.trades.filter((t) => t.date === open)}
          checklist={checklists.get(open)}
          onClose={() => setDay(null)}
        />
      )}
    </>
  );
}

function DayDialog({
  date,
  trades,
  checklist,
  onClose,
}: {
  date: string;
  trades: Trade[];
  checklist: DailyChecklist | undefined;
  onClose: () => void;
}) {
  const stats = summarise(trades);
  const heading = 'flex items-baseline justify-between gap-3 border-b pb-2 font-semibold';
  return (
    <Dialog title={formatLongDate(date)} onClose={onClose} wide>
      <div className="space-y-6">
        <section>
          <h3 className={heading}>
            Trades
            {stats.closedTrades > 0 && <Pnl value={stats.totalPnl} />}
          </h3>
          {trades.length ? (
            <div className="-mx-4 sm:-mx-5">
              <TradeList trades={[...trades].reverse()} />
            </div>
          ) : (
            <p className="py-3 text-sm text-muted">No trades on this day.</p>
          )}
        </section>
        <section>
          <h3 className={heading}>
            Checklist
            {checklist && <span>{formatDailyScore(calcScore([checklist]))}</span>}
          </h3>
          {checklist ? (
            <AnswerList checklist={checklist} />
          ) : (
            <p className="py-3 text-sm text-muted">Not filled.</p>
          )}
        </section>
        <div className="flex flex-wrap justify-end gap-3">
          <Link to={`/checklist?date=${date}`} className={buttonClass('secondary')}>
            {checklist ? 'Edit checklist' : 'Fill checklist'}
          </Link>
          <Link to={`/trades/new?date=${date}`} className={buttonClass()}>
            <Plus className="size-4" aria-hidden />
            Add entry
          </Link>
        </div>
      </div>
    </Dialog>
  );
}
