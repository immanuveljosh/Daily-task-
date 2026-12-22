import { CircleAlert, CircleCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Field, FieldError, Input, Textarea } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, FormError, Skeleton } from '@/components/ui/states';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/lib/cn';
import { CHECKLIST_TIMEZONE, formatLongDate, isDateString } from '@/lib/date';
import { calcScore, formatDailyScore, isGoodAnswer, NOT_FILLED, QUESTIONS, type Question } from '@/lib/score';
import { api } from '@/services';
import type { ChecklistInput, DailyChecklist } from '@/types';

export function ChecklistPage() {
  const today = useToday(CHECKLIST_TIMEZONE);
  const [params, setParams] = useSearchParams();
  const asked = params.get('date');
  const date = isDateString(asked) && asked <= today ? asked : today;

  return (
    <>
      <PageHeader title="Daily checklist" note={`${formatLongDate(date)}${date === today ? ' (today)' : ''}`}>
        <Field label="Day" className="flex items-center gap-2 [&_label]:mb-0">
          {(control) => (
            <Input
              {...control}
              type="date"
              max={today}
              value={date}
              className="w-auto"
              onChange={(e) => {
                const next = e.target.value;
                if (isDateString(next) && next <= today) setParams(next === today ? {} : { date: next });
              }}
            />
          )}
        </Field>
        {date !== today && (
          <Button variant="secondary" onClick={() => setParams({})}>
            Go to today
          </Button>
        )}
      </PageHeader>
      <DayChecklist key={date} date={date} />
    </>
  );
}

function DayChecklist({ date }: { date: string }) {
  // Wrapped, because `null` is a real answer here: this day is not filled.
  const { data, error, reload, setData } = useAsync(async () => ({ checklist: await api.checklists.get(date) }), [date]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Skeleton heights={[230, 230, 230]} />;
  return <ChecklistForm date={date} saved={data.checklist} onSaved={(checklist) => setData({ checklist })} />;
}

type Draft = { [Q in Question as Q['id']]: boolean | null } & { [Q in Question as Q['reason']]: string };

const toDraft = (c: DailyChecklist | null): Draft => ({
  followedSlTarget: c?.followedSlTarget ?? null,
  overtraded: c?.overtraded ?? null,
  followedStrategy: c?.followedStrategy ?? null,
  reason1: c?.reason1 ?? '',
  reason2: c?.reason2 ?? '',
  reason3: c?.reason3 ?? '',
});

/** `null` until all three questions are answered. */
function toInput(d: Draft): ChecklistInput | null {
  const { followedSlTarget, overtraded, followedStrategy } = d;
  if (followedSlTarget === null || overtraded === null || followedStrategy === null) return null;
  return { followedSlTarget, overtraded, followedStrategy, reason1: d.reason1, reason2: d.reason2, reason3: d.reason3 };
}

function ChecklistForm({
  date,
  saved,
  onSaved,
}: {
  date: string;
  saved: DailyChecklist | null;
  onSaved: (checklist: DailyChecklist) => void;
}) {
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(() => toDraft(saved));
  const [showMissing, setShowMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const input = toInput(draft);
  const before = toDraft(saved);
  const changed = (Object.keys(draft) as (keyof Draft)[]).some((key) => draft[key] !== before[key]);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!input) {
      setShowMissing(true);
      const first = QUESTIONS.find((q) => draft[q.id] === null);
      form.current?.querySelector<HTMLInputElement>(`input[name="${first?.id}"]`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const checklist = await api.checklists.save(date, input);
      onSaved(checklist);
      setDraft(toDraft(checklist));
      toast(`Checklist saved. Score: ${formatDailyScore(calcScore([checklist]))}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-3xl space-y-4">
      {QUESTIONS.map((q) => (
        <QuestionCard
          key={q.id}
          question={q}
          answer={draft[q.id]}
          reason={draft[q.reason]}
          missing={showMissing && draft[q.id] === null}
          onAnswer={(answer) => set({ [q.id]: answer })}
          onReason={(reason) => set({ [q.reason]: reason })}
        />
      ))}

      <FormError message={error} />

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-xl border bg-surface p-3 shadow-lg sm:px-5 lg:bottom-4">
        <p aria-live="polite">
          <span className="block font-semibold">{input ? formatDailyScore(calcScore([input])) : NOT_FILLED}</span>
          <span className="block text-xs text-muted">
            {changed ? 'Not saved yet' : saved ? 'Saved' : 'Answer all 3 questions'}
          </span>
        </p>
        <Button type="submit" className="min-w-28" loading={saving} disabled={!changed && saved !== null}>
          Save
        </Button>
      </div>
    </form>
  );
}

function QuestionCard({
  question,
  answer,
  reason,
  missing,
  onAnswer,
  onReason,
}: {
  question: Question;
  answer: boolean | null;
  reason: string;
  missing: boolean;
  onAnswer: (answer: boolean) => void;
  onReason: (reason: string) => void;
}) {
  const errorId = `${question.id}-error`;
  return (
    <section className="rounded-xl border bg-surface p-4 sm:p-5">
      <fieldset aria-describedby={missing ? errorId : undefined}>
        <legend className="text-lg font-semibold">{question.text}</legend>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[true, false].map((value) => {
            const selected = answer === value;
            const good = isGoodAnswer(question, value);
            const Icon = good ? CircleCheck : CircleAlert;
            return (
              <label
                key={String(value)}
                className={cn(
                  'flex h-14 items-center justify-center gap-2 rounded-lg border-2 text-lg font-semibold transition-colors',
                  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink',
                  !selected && 'border-line hover:border-line-strong hover:bg-sunken',
                  selected && good && 'border-profit-fill bg-profit-soft text-profit',
                  selected && !good && 'border-loss-fill bg-loss-soft text-loss',
                )}
              >
                <input
                  type="radio"
                  name={question.id}
                  className="sr-only"
                  checked={selected}
                  onChange={() => onAnswer(value)}
                />
                {selected && <Icon className="size-5" aria-hidden />}
                {value ? 'Yes' : 'No'}
              </label>
            );
          })}
        </div>
        <FieldError id={errorId} message={missing ? 'Choose Yes or No.' : undefined} />
      </fieldset>
      <Field label="Reason or experience" optional className="mt-4">
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={500}
            className="min-h-16"
            value={reason}
            onChange={(e) => onReason(e.target.value)}
          />
        )}
      </Field>
    </section>
  );
}
