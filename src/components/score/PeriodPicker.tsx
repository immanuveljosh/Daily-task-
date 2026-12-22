import { Field, Select } from '@/components/ui/Field';
import type { Period } from '@/hooks/usePeriod';
import { cn } from '@/lib/cn';
import { formatMonthName } from '@/lib/date';
import { monthsOf } from './monthsOf';

export function PeriodPicker({ period, yearOnly, className }: { period: Period; yearOnly?: boolean; className?: string }) {
  const { year, years, month, thisMonth, set } = period;
  return (
    <div className={cn('flex gap-3', className)}>
      {!yearOnly && (
        <Field label="Month" className="flex-1">
          {(c) => (
            <Select {...c} value={month.slice(5)} onChange={(e) => set({ month: e.target.value })}>
              {monthsOf(year).map((m) => (
                <option key={m} value={m.slice(5)} disabled={m > thisMonth}>
                  {formatMonthName(m, 'long')}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field label="Year" className="flex-1">
        {(c) => (
          <Select {...c} value={year} onChange={(e) => set({ year: e.target.value })}>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}
