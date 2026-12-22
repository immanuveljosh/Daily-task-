import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ChartCard } from '@/components/charts/ChartCard';
import { MonthlyScoreChart, type MonthScore } from '@/components/charts/charts';
import { buttonClass } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Card, CardHeader, Segmented } from '@/components/ui/misc';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { StatCard } from '@/components/ui/StatCard';
import { usePeriod } from '@/hooks/usePeriod';
import { cn } from '@/lib/cn';
import { formatLongDate, formatMonth, formatMonthName } from '@/lib/date';
import {
  calcScore,
  formatDailyScore,
  formatDays,
  formatPeriodScore,
  inPeriod,
  isGoodAnswer,
  NOT_FILLED,
  QUESTIONS,
} from '@/lib/score';
import type { DailyChecklist } from '@/types';
import { AnswerList } from './AnswerList';
import { monthsOf } from './monthsOf';
import { PeriodPicker } from './PeriodPicker';

const TABS = [
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
] as const;

/** Calendar colours by points, 0 to 3. */
const TONES = ['bg-loss-soft text-loss', 'bg-warn-soft text-warn', 'bg-profit-soft text-profit', 'bg-score-full text-white'];

/** Daily, monthly and yearly scores of one user. Used by the user and by the admin. */
export function ScoreView({ checklists, canEdit }: { checklists: DailyChecklist[]; canEdit?: boolean }) {
  const period = usePeriod(checklists[0]?.date);
  const { month, year, params, set } = period;
  const tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'daily';

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 p-3 sm:p-4">
        <Segmented
          label="View"
          options={[...TABS]}
          value={tab}
          onChange={(next) => set({ tab: next })}
          className="w-full sm:w-72"
        />
        <PeriodPicker period={period} yearOnly={tab === 'yearly'} className="w-full sm:w-72" />
      </Card>
      {tab === 'daily' && (
        <DailyTab month={month} today={period.today} checklists={inPeriod(checklists, month)} canEdit={canEdit} />
      )}
      {tab === 'monthly' && <MonthlyTab month={month} checklists={inPeriod(checklists, month)} />}
      {tab === 'yearly' && <YearlyTab year={year} checklists={inPeriod(checklists, year)} />}
    </div>
  );
}

function DailyTab({
  month,
  today,
  checklists,
  canEdit,
}: {
  month: string;
  today: string;
  checklists: DailyChecklist[];
  canEdit?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const byDate = new Map(checklists.map((c) => [c.date, c]));
  const selected = open ? byDate.get(open) : undefined;

  return (
    <>
      <MonthCalendar
        month={month}
        today={today}
        caption={`${formatMonth(month)}: checklist score per day`}
        onSelect={setOpen}
        cell={(date) => {
          const checklist = byDate.get(date);
          if (!checklist) {
            return {
              label: NOT_FILLED,
              content: <span className="block text-[0.625rem] leading-tight text-muted sm:text-xs">{NOT_FILLED}</span>,
            };
          }
          const score = calcScore([checklist]);
          return {
            label: `score ${formatDailyScore(score)}`,
            tone: TONES[score.points],
            content: (
              <>
                <span className="block text-sm font-semibold">
                  {score.points}/{score.maxPoints}
                </span>
                <span className="block text-xs">{score.percent}%</span>
              </>
            ),
          };
        }}
      />
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted" aria-label="Colours">
        {TONES.map((tone, points) => (
          <li key={tone} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-3.5 rounded border', tone)} />
            {points}/{QUESTIONS.length}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-3.5 rounded border bg-surface" />
          {NOT_FILLED}, not counted
        </li>
      </ul>

      {open && (
        <Dialog title={formatLongDate(open)} onClose={() => setOpen(null)}>
          <p className="text-lg font-semibold">{formatDailyScore(calcScore(selected ? [selected] : []))}</p>
          {selected ? (
            <div className="mt-2 border-t">
              <AnswerList checklist={selected} />
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">There is no checklist for this day, so it does not affect any score.</p>
          )}
          {canEdit && (
            <div className="mt-4 flex justify-end">
              <Link to={`/checklist?date=${open}`} className={buttonClass()}>
                <Pencil className="size-4" aria-hidden />
                {selected ? 'Edit checklist' : 'Fill checklist'}
              </Link>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

function MonthlyTab({ month, checklists }: { month: string; checklists: DailyChecklist[] }) {
  const score = calcScore(checklists);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard label={formatMonth(month)} value={formatPeriodScore(score)} note="Points out of the most possible on filled days" />
        <StatCard label="Filled days" value={score.filledDays} note="Other days are not counted" />
        <StatCard label="Points" value={score.filledDays ? `${score.points}/${score.maxPoints}` : '–'} note="1 for each good answer" />
      </div>
      <Card>
        <CardHeader title="Good answers by question" note="Share of filled days" />
        {score.filledDays === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">No checklists in {formatMonth(month)} yet.</p>
        ) : (
          <ul className="space-y-5 p-4 sm:p-5">
            {QUESTIONS.map((q) => {
              const good = checklists.filter((c) => isGoodAnswer(q, c[q.id])).length;
              const percent = Math.round((good / checklists.length) * 100);
              return (
                <li key={q.id}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span>{q.text}</span>
                    <span className="font-semibold">{percent}%</span>
                  </div>
                  <div aria-hidden className="mt-2 h-2.5 rounded-r bg-sunken">
                    <div className="h-full rounded-r bg-brand" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-muted">
                    “{q.good ? 'Yes' : 'No'}” on {good} of {formatDays(checklists.length)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

function YearlyTab({ year, checklists }: { year: string; checklists: DailyChecklist[] }) {
  const score = calcScore(checklists);
  const months: MonthScore[] = monthsOf(year).map((month) => ({ month, ...calcScore(inPeriod(checklists, month)) }));
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard label={`Full year ${year}`} value={formatPeriodScore(score)} note="Points out of the most possible on filled days" />
        <StatCard label="Filled days" value={score.filledDays} note="Other days are not counted" />
        <StatCard label="Points" value={score.filledDays ? `${score.points}/${score.maxPoints}` : '–'} note="1 for each good answer" />
      </div>
      <ChartCard
        title="Score by month"
        note="In percent. Months with no filled days have no bar."
        rows={score.filledDays ? months : []}
        rowKey={(m) => m.month}
        empty={`No checklists in ${year} yet.`}
        columns={[
          { label: 'Month', value: (m) => formatMonthName(m.month, 'long') },
          { label: 'Filled days', value: (m) => m.filledDays, right: true },
          { label: 'Score', value: (m) => (m.percent === null ? NOT_FILLED : `${m.percent}%`), right: true },
        ]}
      >
        <MonthlyScoreChart data={months} />
      </ChartCard>
    </>
  );
}
