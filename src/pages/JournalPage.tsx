import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  NotebookText,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SideBadge, TradePnl, useDeleteTrade } from '@/components/trades/TradeBits';
import { Button, buttonClass } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { Card, PageHeader } from '@/components/ui/misc';
import { SortHeader } from '@/components/ui/SortHeader';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { useFormat } from '@/hooks/useFormat';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/lib/cn';
import { downloadCsv, tradesToCsv } from '@/lib/csv';
import { formatDate, isDateString } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { calcRiskReward, formatRiskReward, SIDE_LABELS, type TradeResult } from '@/lib/trade';
import { SORT_KEYS, type SortKey, type TradeFilters, type TradeSort } from '@/lib/tradeQuery';
import { api } from '@/services';
import { SYMBOLS, type Trade } from '@/types';

const PAGE_SIZES = [10, 25, 50];
const RESULTS: Record<TradeResult, string> = { win: 'Win', loss: 'Loss', breakeven: 'Breakeven', open: 'Open' };

const COLUMNS: { key: SortKey; label: string; right?: boolean }[] = [
  { key: 'date', label: 'Date' },
  { key: 'symbol', label: 'Symbol' },
  { key: 'side', label: 'Side' },
  { key: 'quantity', label: 'Quantity', right: true },
  { key: 'strategy', label: 'Strategy' },
  { key: 'riskReward', label: 'Risk:reward', right: true },
  { key: 'pnl', label: 'Net P&L', right: true },
];

const pick = <T extends string>(value: string | null, allowed: readonly T[]) => allowed.find((a) => a === value);

/** Filters, sorting and the page live in the address, so Back returns to the same view. */
function readView(params: URLSearchParams) {
  const date = (key: string) => {
    const v = params.get(key);
    return isDateString(v) ? v : undefined;
  };
  const filters: TradeFilters = {
    search: params.get('search') ?? undefined,
    from: date('from'),
    to: date('to'),
    symbol: pick(params.get('symbol'), SYMBOLS),
    strategy: params.get('strategy') ?? undefined,
    result: pick(params.get('result'), Object.keys(RESULTS) as TradeResult[]),
  };
  const sort: TradeSort = {
    key: pick(params.get('sort'), SORT_KEYS) ?? 'date',
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
  };
  const size = Number(params.get('size'));
  return {
    filters,
    sort,
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    pageSize: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0]!,
  };
}

export default function JournalPage() {
  const [params, setParams] = useSearchParams();
  const { filters, sort, page, pageSize } = readView(params);
  const { currency } = useFormat();
  const today = useToday();
  const toast = useToast();
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { data, error, loading, reload } = useAsync(
    () => api.trades.query({ filters, sort, page, pageSize }),
    [params.toString()],
  );
  const strategies = useAsync(() => api.trades.strategies(), []);
  const remove = useDeleteTrade(() => {
    void reload();
    void strategies.reload();
  });

  /** Any change except the page itself returns to page 1. */
  function setView(patch: Record<string, string | undefined>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!('page' in patch)) next.delete('page');
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  const active = Object.values(filters).filter(Boolean).length;
  const activeInPanel = active - (filters.search ? 1 : 0);
  const clear = () => setView(Object.fromEntries(Object.keys(filters).map((k) => [k, undefined])));

  async function exportCsv() {
    setExporting(true);
    try {
      const trades = await api.trades.list(filters);
      downloadCsv(`trades-${today}.csv`, tradesToCsv(trades, currency));
      toast(`Exported ${trades.length} ${trades.length === 1 ? 'trade' : 'trades'}.`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setExporting(false);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <>
      <PageHeader title="Journal" note={data ? `${data.total} ${data.total === 1 ? 'trade' : 'trades'}` : undefined}>
        <Button variant="secondary" onClick={exportCsv} loading={exporting} disabled={!data?.total}>
          {!exporting && <Download className="size-4" aria-hidden />}
          Export CSV
        </Button>
        <Link to="/trades/new" className={buttonClass()}>
          <Plus className="size-4" aria-hidden />
          Add entry
        </Link>
      </PageHeader>

      <Card className="mb-4 p-3 sm:p-4">
        <div className="flex gap-2">
          <SearchBox value={filters.search ?? ''} onChange={(search) => setView({ search })} />
          <Button
            variant="secondary"
            className="lg:hidden"
            aria-expanded={showFilters}
            aria-controls="journal-filters"
            onClick={() => setShowFilters((s) => !s)}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            Filters{activeInPanel > 0 && ` (${activeInPanel})`}
          </Button>
        </div>
        <div
          id="journal-filters"
          className={cn('mt-4 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid lg:grid-cols-5', showFilters ? 'grid' : 'hidden')}
        >
          <Field label="From">
            {(c) => (
              <Input {...c} type="date" max={filters.to ?? today} value={filters.from ?? ''} onChange={(e) => setView({ from: e.target.value })} />
            )}
          </Field>
          <Field label="To">
            {(c) => (
              <Input {...c} type="date" min={filters.from} max={today} value={filters.to ?? ''} onChange={(e) => setView({ to: e.target.value })} />
            )}
          </Field>
          <FilterSelect
            label="Symbol"
            value={filters.symbol}
            options={SYMBOLS.map((s) => [s, s])}
            onChange={(symbol) => setView({ symbol })}
          />
          <FilterSelect
            label="Strategy"
            value={filters.strategy}
            options={(strategies.data ?? []).map((s) => [s, s])}
            onChange={(strategy) => setView({ strategy })}
          />
          <FilterSelect
            label="Result"
            value={filters.result}
            options={Object.entries(RESULTS)}
            onChange={(result) => setView({ result })}
          />
        </div>
        {strategies.error && (
          <p role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-loss">
            The strategy list could not be loaded.
            <Button variant="ghost" size="sm" onClick={strategies.reload}>
              Try again
            </Button>
          </p>
        )}
        {active > 0 && (
          <Button variant="ghost" size="sm" className="mt-2" onClick={clear}>
            Clear filters
          </Button>
        )}
      </Card>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton heights={[420]} />
      ) : data.total === 0 ? (
        <Card>
          {active > 0 ? (
            <EmptyState
              icon={Search}
              title="No trades match these filters"
              action={
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={NotebookText}
              title="No trades yet"
              action={
                <Link to="/trades/new" className={buttonClass()}>
                  Add entry
                </Link>
              }
            >
              Add your first trade to start seeing results here.
            </EmptyState>
          )}
        </Card>
      ) : (
        <div className={cn('transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
          <Card className="overflow-hidden">
            <div className="flex items-end gap-2 border-b p-3 lg:hidden">
              <Field label="Sort by" className="flex-1">
                {(c) => (
                  <Select {...c} value={sort.key} onChange={(e) => setView({ sort: e.target.value })}>
                    {COLUMNS.map((col) => (
                      <option key={col.key} value={col.key}>
                        {col.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Button variant="secondary" onClick={() => setView({ dir: sort.dir === 'asc' ? undefined : 'asc' })}>
                {sort.dir === 'asc' ? <ArrowUp className="size-4" aria-hidden /> : <ArrowDown className="size-4" aria-hidden />}
                {sort.dir === 'asc' ? 'Ascending' : 'Descending'}
              </Button>
            </div>
            <TradeTable trades={data.items} sort={sort} setView={setView} onDelete={remove.ask} />
            <TradeCards trades={data.items} onDelete={remove.ask} />
          </Card>

          <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <label className="flex items-center gap-2 text-muted">
              Rows
              <Select className="w-20" value={pageSize} onChange={(e) => setView({ size: e.target.value })}>
                {PAGE_SIZES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </Select>
            </label>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Previous page"
                disabled={data.page <= 1}
                onClick={() => setView({ page: String(data.page - 1) })}
              >
                <ChevronLeft className="size-5" aria-hidden />
              </Button>
              <span aria-live="polite" className="px-1">
                Page {data.page} of {pages}
              </span>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Next page"
                disabled={data.page >= pages}
                onClick={() => setView({ page: String(data.page + 1) })}
              >
                <ChevronRight className="size-5" aria-hidden />
              </Button>
            </div>
          </nav>
        </div>
      )}
      {remove.dialog}
    </>
  );
}

/** Waits for a pause in typing before searching. */
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should restart the timer
  }, [text]);
  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <Input
        type="search"
        aria-label="Search trades"
        placeholder="Search symbol, strategy or notes"
        className="pl-9"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: [value: string, label: string][];
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      {(c) => (
        <Select {...c} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">All</option>
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

interface RowsProps {
  trades: Trade[];
  onDelete: (trade: Trade) => void;
}

function RowActions({ trade, onDelete }: { trade: Trade; onDelete: (trade: Trade) => void }) {
  const name = `${trade.symbol} on ${formatDate(trade.date)}`;
  return (
    <div className="flex justify-end">
      <Link to={`/trades/${trade.id}/edit`} aria-label={`Edit ${name}`} title="Edit" className={buttonClass('ghost', 'icon')}>
        <Pencil className="size-4" aria-hidden />
      </Link>
      <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} title="Delete" onClick={() => onDelete(trade)}>
        <Trash2 className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

function TradeTable({
  trades,
  sort,
  setView,
  onDelete,
}: RowsProps & { sort: TradeSort; setView: (patch: Record<string, string | undefined>) => void }) {
  return (
    <table className="hidden w-full text-left text-sm lg:table">
      <thead className="border-b text-muted">
        <tr>
          {COLUMNS.map(({ key, label, right }) => {
            const dir = sort.key === key ? sort.dir : null;
            return (
              <SortHeader
                key={key}
                label={label}
                right={right}
                dir={dir}
                onSort={() => setView({ sort: key, dir: dir === 'desc' ? 'asc' : undefined })}
              />
            );
          })}
          <th scope="col">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {trades.map((t) => (
          <tr key={t.id} className="hover:bg-sunken/50">
            <td className="whitespace-nowrap px-4 py-2 tabular-nums">
              {formatDate(t.date)} <span className="text-muted">{t.time}</span>
            </td>
            <td className="px-4 py-2">
              <Link to={`/trades/${t.id}`} className="font-medium text-brand-ink underline-offset-4 hover:underline">
                {t.symbol}
              </Link>
            </td>
            <td className="px-4 py-2">
              <SideBadge side={t.side} />
            </td>
            <td className="px-4 py-2 text-right tabular-nums">{formatNumber(t.quantity)}</td>
            <td className="px-4 py-2">{t.strategy || '–'}</td>
            <td className="px-4 py-2 text-right tabular-nums">{formatRiskReward(calcRiskReward(t))}</td>
            <td className="whitespace-nowrap px-4 py-2 text-right">
              <TradePnl trade={t} />
            </td>
            <td className="py-1 pr-2">
              <RowActions trade={t} onDelete={onDelete} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TradeCards = ({ trades, onDelete }: RowsProps) => (
  <ul className="divide-y lg:hidden">
    {trades.map((t) => (
      <li key={t.id} className="flex items-center gap-1 py-2 pl-4 pr-1">
        <Link to={`/trades/${t.id}`} className="min-w-0 flex-1 py-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">{t.symbol}</span>
            <span className="text-sm">
              <TradePnl trade={t} />
            </span>
          </span>
          <span className="mt-1 block text-sm text-muted">
            {SIDE_LABELS[t.side]} · {formatDate(t.date)}
            {t.strategy && ` · ${t.strategy}`}
          </span>
        </Link>
        <RowActions trade={t} onDelete={onDelete} />
      </li>
    ))}
  </ul>
);
