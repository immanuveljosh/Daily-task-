import { useFormat } from '@/hooks/useFormat';
import { cn } from '@/lib/cn';

export const pnlColor = (value: number) => (value > 0 ? 'text-profit' : value < 0 ? 'text-loss' : 'text-ink');

/** Green with + for profit, red with - for loss. */
export function Pnl({ value, compact, className }: { value: number; compact?: boolean; className?: string }) {
  const { signed, compactSigned } = useFormat();
  return <span className={cn('whitespace-nowrap', pnlColor(value), className)}>{compact ? compactSigned(value) : signed(value)}</span>;
}
