import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReactNode } from 'react';
import { Pnl } from '@/components/trades/Pnl';
import { useFormat } from '@/hooks/useFormat';
import { formatDate, formatDayMonth, formatMonth, formatMonthName } from '@/lib/date';
import { formatPercent } from '@/lib/money';
import { formatPeriodScore, type Score } from '@/lib/score';
import type { DayPnl, EquityPoint, GroupPnl } from '@/lib/stats';

const axis = { stroke: 'var(--line)', tick: { fill: 'var(--muted)', fontSize: 12 }, tickLine: false } as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Tooltip box. Recharts passes the hovered row in `payload`. */
function Tip<T>({
  active,
  payload,
  children,
}: {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  children: (row: T) => ReactNode;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return <div className="rounded-lg border bg-surface px-3 py-2 text-sm shadow-lg">{children(row as T)}</div>;
}

interface ShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  value?: unknown;
}

const signedValue = (value: unknown) => Number(Array.isArray(value) ? value[1] : value) || 0;

/** A bar with rounded corners at its data end only. Green above zero, red below. */
function SignedBar({ x = 0, y = 0, width = 0, height = 0, value, vertical }: ShapeProps & { vertical?: boolean }) {
  const v = signedValue(value);
  const w = Math.abs(width);
  const h = Math.abs(height);
  if (!w || !h || !v) return null;
  const left = Math.min(x, x + width);
  const top = Math.min(y, y + height);
  const r = Math.min(4, w / 2, h / 2);
  const right = left + w;
  const bottom = top + h;
  let d: string;
  if (vertical) {
    d =
      v > 0
        ? `M${left},${top}H${right - r}Q${right},${top} ${right},${top + r}V${bottom - r}Q${right},${bottom} ${right - r},${bottom}H${left}Z`
        : `M${right},${top}H${left + r}Q${left},${top} ${left},${top + r}V${bottom - r}Q${left},${bottom} ${left + r},${bottom}H${right}Z`;
  } else {
    d =
      v > 0
        ? `M${left},${bottom}V${top + r}Q${left},${top} ${left + r},${top}H${right - r}Q${right},${top} ${right},${top + r}V${bottom}Z`
        : `M${left},${top}V${bottom - r}Q${left},${bottom} ${left + r},${bottom}H${right - r}Q${right},${bottom} ${right},${bottom - r}V${top}Z`;
  }
  return <path d={d} fill={v > 0 ? 'var(--profit-fill)' : 'var(--loss-fill)'} />;
}

export function EquityChart({ data }: { data: EquityPoint[] }) {
  const { compactMoney, signed, money } = useFormat();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" tickFormatter={formatDayMonth} minTickGap={32} {...axis} />
        <YAxis tickFormatter={compactMoney} width={64} {...axis} axisLine={false} />
        <ReferenceLine y={0} stroke="var(--line-strong)" />
        <Tooltip
          cursor={{ stroke: 'var(--line-strong)' }}
          content={(p) => (
            <Tip<EquityPoint> active={p.active} payload={p.payload}>
              {(d) => (
                <>
                  <p className="text-muted">{formatDate(d.date)}</p>
                  <p className="font-semibold">{money(d.equity)}</p>
                  <p>
                    Day: <Pnl value={d.pnl} />
                  </p>
                </>
              )}
            </Tip>
          )}
        />
        <Area
          type="linear"
          dataKey="equity"
          name="Total P&L"
          stroke="var(--brand-ink)"
          strokeWidth={2}
          fill="var(--brand-ink)"
          fillOpacity={0.1}
          dot={data.length === 1 ? { r: 4 } : false}
          activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
          isAnimationActive={false}
          aria-label={`Latest total ${signed(data.at(-1)?.equity ?? 0)}`}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DailyPnlChart({ data }: { data: DayPnl[] }) {
  const { compactMoney } = useFormat();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="12%">
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" tickFormatter={formatDayMonth} minTickGap={32} {...axis} />
        <YAxis tickFormatter={compactMoney} width={64} {...axis} axisLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--sunken)' }}
          content={(p) => (
            <Tip<DayPnl> active={p.active} payload={p.payload}>
              {(d) => (
                <>
                  <p className="text-muted">{formatDate(d.date)}</p>
                  <p className="font-semibold">
                    <Pnl value={d.pnl} />
                  </p>
                  <p>{plural(d.trades, 'closed trade')}</p>
                </>
              )}
            </Tip>
          )}
        />
        <Bar dataKey="pnl" name="Net P&L" maxBarSize={24} shape={(p: ShapeProps) => <SignedBar {...p} />} isAnimationActive={false} />
        <ReferenceLine y={0} stroke="var(--line-strong)" />
      </BarChart>
    </ResponsiveContainer>
  );
}

const MAX_GROUPS = 10;

/** The biggest results by size. The table view lists every group. */
export function GroupPnlChart({ data }: { data: GroupPnl[] }) {
  const { compactSigned } = useFormat();
  const shown = [...data]
    .sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl))
    .slice(0, MAX_GROUPS)
    .sort((a, b) => b.pnl - a.pnl);
  const low = Math.min(0, ...shown.map((g) => g.pnl));
  const high = Math.max(0, ...shown.map((g) => g.pnl));
  // Fixed room for the value label beyond the longest bar on each side.
  const labelRoom = { left: low < 0 ? 60 : 0, right: high > 0 ? 60 : 0 };

  return (
    <>
      <ResponsiveContainer width="100%" height={shown.length * 36 + 8}>
        <BarChart data={shown} layout="vertical" margin={{ top: 4, right: 0, bottom: 4, left: 0 }}>
          <XAxis type="number" domain={[low, high]} padding={labelRoom} hide />
          <YAxis
            type="category"
            dataKey="name"
            width={112}
            {...axis}
            axisLine={false}
            tickFormatter={(name: string) => (name.length > 14 ? `${name.slice(0, 13)}…` : name)}
          />
          <ReferenceLine x={0} stroke="var(--line-strong)" />
          <Tooltip
            cursor={{ fill: 'var(--sunken)' }}
            content={(p) => (
              <Tip<GroupPnl> active={p.active} payload={p.payload}>
                {(d) => (
                  <>
                    <p className="text-muted">{d.name}</p>
                    <p className="font-semibold">
                      <Pnl value={d.pnl} />
                    </p>
                    <p>
                      {plural(d.trades, 'trade')}, {formatPercent(d.winRate)} won
                    </p>
                  </>
                )}
              </Tip>
            )}
          />
          <Bar
            dataKey="pnl"
            name="Net P&L"
            barSize={16}
            shape={(p: ShapeProps) => <SignedBar {...p} vertical />}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="pnl"
              content={(p) => {
                const box = p.viewBox as ShapeProps | undefined;
                const v = Number(p.value) || 0;
                const x = box?.x ?? 0;
                const w = box?.width ?? 0;
                return (
                  <text
                    x={v < 0 ? Math.min(x, x + w) - 6 : Math.max(x, x + w) + 6}
                    y={(box?.y ?? 0) + (box?.height ?? 0) / 2}
                    dominantBaseline="central"
                    textAnchor={v < 0 ? 'end' : 'start'}
                    fontSize={12}
                    fontWeight={500}
                    fill="var(--ink)"
                  >
                    {compactSigned(v)}
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {data.length > MAX_GROUPS && (
        <p className="mt-2 text-xs text-muted">
          Largest {MAX_GROUPS} of {data.length}. The table shows all.
        </p>
      )}
    </>
  );
}

export interface MonthScore extends Score {
  /** `YYYY-MM` */
  month: string;
}

/** Twelve monthly scores. The number above each bar tells a 0% month from an empty one. */
export function MonthlyScoreChart({ data }: { data: MonthScore[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="month" tickFormatter={(m: string) => formatMonthName(m)} interval="preserveStartEnd" {...axis} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} width={44} {...axis} axisLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--sunken)' }}
          content={(p) => (
            <Tip<MonthScore> active={p.active} payload={p.payload}>
              {(d) => (
                <>
                  <p className="text-muted">{formatMonth(d.month)}</p>
                  <p className="font-semibold">{formatPeriodScore(d)}</p>
                </>
              )}
            </Tip>
          )}
        />
        <Bar dataKey="percent" name="Score" maxBarSize={24} radius={[4, 4, 0, 0]} fill="var(--brand)" isAnimationActive={false}>
          <LabelList dataKey="percent" position="top" fontSize={12} fontWeight={500} fill="var(--ink)" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
