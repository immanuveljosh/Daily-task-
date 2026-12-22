import { useSearchParams } from 'react-router';
import { CHECKLIST_TIMEZONE, monthOf } from '@/lib/date';
import { useToday } from './useToday';

/**
 * The month and year being looked at, kept in the address so links and Back work.
 * `firstDate` is the oldest filled day, which sets how far back the year list goes.
 */
export function usePeriod(firstDate: string | null | undefined) {
  const today = useToday(CHECKLIST_TIMEZONE);
  const [params, setParams] = useSearchParams();
  const thisMonth = monthOf(today);
  const thisYear = Number(today.slice(0, 4));

  // Last year is always offered, so older days can still be filled in.
  const oldest = Math.min(thisYear - 1, firstDate ? Number(firstDate.slice(0, 4)) : thisYear);
  const years = Array.from({ length: thisYear - oldest + 1 }, (_, i) => String(thisYear - i));

  const year = years.find((y) => y === params.get('year')) ?? String(thisYear);
  const askedMonth = params.get('month') ?? '';
  const wanted = `${year}-${/^(0[1-9]|1[0-2])$/.test(askedMonth) ? askedMonth : thisMonth.slice(5)}`;
  const month = wanted > thisMonth ? thisMonth : wanted;

  const set = (patch: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(patch)) next.set(key, value);
        return next;
      },
      { replace: true },
    );

  return { today, thisMonth, year, years, month, params, set };
}

export type Period = ReturnType<typeof usePeriod>;
