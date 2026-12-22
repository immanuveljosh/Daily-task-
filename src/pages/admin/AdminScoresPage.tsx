import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PeriodPicker } from '@/components/score/PeriodPicker';
import { Input } from '@/components/ui/Field';
import { Card, PageHeader } from '@/components/ui/misc';
import { SortHeader } from '@/components/ui/SortHeader';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useAsync } from '@/hooks/useAsync';
import { usePeriod } from '@/hooks/usePeriod';
import { cn } from '@/lib/cn';
import { formatMonth } from '@/lib/date';
import { formatDailyScore, NOT_FILLED } from '@/lib/score';
import { api, type UserScores } from '@/services';

type Key = 'name' | 'email' | 'today' | 'month' | 'year' | 'days';

const sortValue: Record<Key, (r: UserScores) => string | number | null> = {
  name: (r) => r.user.name.toLowerCase(),
  email: (r) => r.user.email,
  today: (r) => r.today.percent,
  month: (r) => r.month.percent,
  year: (r) => r.year.percent,
  days: (r) => r.year.filledDays,
};

/** Users with nothing filled always come last. */
function sortRows(rows: UserScores[], key: Key, dir: 'asc' | 'desc') {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = sortValue[key](a);
    const y = sortValue[key](b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}

export default function AdminScoresPage() {
  const [firstDate, setFirstDate] = useState<string | null>(null);
  const period = usePeriod(firstDate);
  const { month, year } = period;
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: Key; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' });

  const { data, error, loading, reload } = useAsync(async () => {
    const result = await api.admin.scores(month);
    setFirstDate(result.firstDate);
    return result.rows;
  }, [month]);

  const term = search.trim().toLowerCase();
  const rows =
    data &&
    sortRows(
      data.filter(({ user }) => user.name.toLowerCase().includes(term) || user.email.includes(term)),
      sort.key,
      sort.dir,
    );

  const head = (key: Key, label: string, right?: boolean) => (
    <SortHeader
      label={label}
      right={right}
      dir={sort.key === key ? sort.dir : null}
      onSort={() =>
        setSort((s) => {
          if (s.key === key) return { key, dir: s.dir === 'asc' ? 'desc' : 'asc' };
          return { key, dir: right ? 'desc' : 'asc' };
        })
      }
    />
  );
  const number = 'px-4 py-3 text-right tabular-nums';
  const percent = (value: number | null) =>
    value === null ? <span className="text-muted">{NOT_FILLED}</span> : `${value}%`;

  return (
    <>
      <PageHeader title="Scores" note="Choose a user to see their daily, monthly and yearly scores." />
      <Card className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 p-3 sm:p-4">
        <div className="relative w-full sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            aria-label="Search users"
            placeholder="Search name or email"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <PeriodPicker period={period} className="w-full sm:w-72" />
      </Card>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !rows ? (
        <Skeleton heights={[320]} />
      ) : (
        <Card className={cn('overflow-hidden transition-opacity', loading && 'opacity-60')}>
          {rows.length === 0 ? (
            <EmptyState icon={Search} title={`No users match “${search.trim()}”`} />
          ) : (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="User scores">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="border-b text-muted">
                  <tr>
                    {head('name', 'Name')}
                    {head('email', 'Email')}
                    {head('today', 'Today', true)}
                    {head('month', formatMonth(month), true)}
                    {head('year', `Year ${year}`, true)}
                    {head('days', `Filled days in ${year}`, true)}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r) => (
                    <tr key={r.user.id} className="hover:bg-sunken/50">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/scores/${r.user.id}?year=${year}&month=${month.slice(5)}`}
                          className="font-medium text-brand-ink underline-offset-4 hover:underline"
                        >
                          {r.user.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted">{r.user.email}</td>
                      <td className={number}>
                        {r.today.percent === null ? percent(null) : formatDailyScore(r.today)}
                      </td>
                      <td className={number}>{percent(r.month.percent)}</td>
                      <td className={number}>{percent(r.year.percent)}</td>
                      <td className={number}>{r.year.filledDays}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
