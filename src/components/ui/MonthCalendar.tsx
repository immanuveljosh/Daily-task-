import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { formatLongDate, monthGrid } from '@/lib/date';
import { Card } from './misc';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface CalendarCell {
  /** Read out after the date. */
  label: string;
  content?: ReactNode;
  /** Colours of a day that has data. */
  tone?: string;
}

/** Month grid of clickable days. Days after today are disabled. */
export function MonthCalendar({
  month,
  today,
  caption,
  cell,
  onSelect,
}: {
  month: string;
  today: string;
  caption: string;
  cell: (date: string) => CalendarCell;
  onSelect: (date: string) => void;
}) {
  return (
    <Card className="overflow-hidden">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs text-muted sm:text-sm">
            {WEEKDAYS.map((name) => (
              <th key={name} scope="col" className="py-2.5 font-medium">
                <abbr title={name} className="no-underline">
                  {name.slice(0, 3)}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, w) => (
            <tr key={w}>
              {week.map((date, i) => {
                if (!date) return <td key={i} className="border-t bg-page/60 not-first:border-l" />;
                const future = date > today;
                const { label, content, tone } = future ? { label: '' } as CalendarCell : cell(date);
                return (
                  <td key={date} className="h-19 border-t p-0 align-top not-first:border-l sm:h-24">
                    <button
                      type="button"
                      disabled={future}
                      onClick={() => onSelect(date)}
                      aria-label={[formatLongDate(date), label].filter(Boolean).join(', ')}
                      aria-current={date === today ? 'date' : undefined}
                      className={cn(
                        'flex size-full flex-col items-start justify-between p-1 text-left -outline-offset-2 transition disabled:opacity-45 sm:p-2.5',
                        tone ? `${tone} hover:opacity-85` : 'enabled:hover:bg-sunken',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-6 place-items-center rounded-full text-xs sm:text-sm',
                          date === today ? 'bg-brand font-semibold text-white' : !tone && 'text-muted',
                        )}
                      >
                        {Number(date.slice(8))}
                      </span>
                      {content && <span className="w-full">{content}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
