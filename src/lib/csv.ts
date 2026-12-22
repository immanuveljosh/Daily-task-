import type { Trade } from '@/types';
import { calcPnl, calcRiskReward, SIDE_LABELS } from './trade';

function cell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  // A leading =, +, - or @ would run as a formula in Excel, so prefix it as text.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function tradesToCsv(trades: Trade[], currency: string): string {
  const columns: [string, (t: Trade) => string | number | null][] = [
    ['Date', (t) => t.date],
    ['Time', (t) => t.time],
    ['Symbol', (t) => t.symbol],
    ['Side', (t) => SIDE_LABELS[t.side]],
    ['Status', (t) => t.status],
    ['Quantity', (t) => t.quantity],
    ['Entry price', (t) => t.entryPrice],
    ['Stop loss', (t) => t.stopLoss],
    ['Target', (t) => t.target],
    ['Exit price', (t) => t.exitPrice],
    ['Fees', (t) => t.fees],
    [`Net P&L (${currency})`, calcPnl],
    ['Risk:reward (1:x)', calcRiskReward],
    ['Strategy', (t) => t.strategy],
    ['Emotion', (t) => t.emotion],
    ['Notes', (t) => t.notes],
  ];
  return [
    columns.map(([name]) => cell(name)).join(','),
    ...trades.map((t) => columns.map(([, get]) => cell(get(t))).join(',')),
  ].join('\r\n');
}

export function downloadCsv(filename: string, csv: string) {
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
