import type { DateString } from '@/types';

/*
 * Days are plain `YYYY-MM-DD` strings. All arithmetic runs in UTC so a day never
 * shifts because of the browser's own timezone.
 */

/** Checklists use Indian market days for everyone, whatever timezone a user picks for trades. */
export const CHECKLIST_TIMEZONE = 'Asia/Kolkata';

const DAY_MS = 86_400_000;

const toUtc = (date: DateString) => new Date(`${date}T00:00:00Z`);
const fromUtc = (d: Date): DateString => d.toISOString().slice(0, 10);

export function isDateString(value: string | null | undefined): value is DateString {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = toUtc(value);
  return !Number.isNaN(d.getTime()) && fromUtc(d) === value;
}

/** Current day and time in a timezone. */
export function nowIn(timezone: string, at: Date = new Date()): { date: DateString; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

export const todayIn = (timezone: string): DateString => nowIn(timezone).date;

export const addDays = (date: DateString, days: number): DateString =>
  fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS));

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: DateString): number => (toUtc(date).getUTCDay() + 6) % 7;

export const monthOf = (date: DateString): string => date.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 7);
}

/** Weeks (Monday first) covering a month. Days outside the month are `null`. */
export function monthGrid(month: string): (DateString | null)[][] {
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number) as [number, number];
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (DateString | null)[] = Array.from({ length: weekdayIndex(first) }, () => null);
  for (let i = 0; i < count; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(key: string, options: Intl.DateTimeFormatOptions) {
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', options);
    formatters.set(key, f);
  }
  return f;
}

/** 5 Mar 2026 */
export const formatDate = (date: DateString) =>
  formatter('date', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(toUtc(date));

/** 5 Mar */
export const formatDayMonth = (date: DateString) =>
  formatter('dm', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(toUtc(date));

/** Thursday 5 March 2026 */
export const formatLongDate = (date: DateString) =>
  formatter('long', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(
    toUtc(date),
  );

/** March 2026 */
export const formatMonth = (month: string) =>
  formatter('month', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(toUtc(`${month}-01`));

/** Mar, or March with `long` */
export const formatMonthName = (month: string, style: 'short' | 'long' = 'short') =>
  formatter(`mn:${style}`, { timeZone: 'UTC', month: style }).format(toUtc(`${month}-01`));

/** 5 Mar 2026, 14:20 in the given timezone */
export const formatTimestamp = (iso: string, timezone: string) =>
  formatter(`ts:${timezone}`, {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
