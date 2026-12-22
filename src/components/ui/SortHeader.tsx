import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/cn';

/** A table heading that sorts its column. */
export function SortHeader({
  label,
  dir,
  right,
  onSort,
}: {
  label: string;
  /** Current direction, or `null` when another column is sorted. */
  dir: 'asc' | 'desc' | null;
  right?: boolean;
  onSort: () => void;
}) {
  const Icon = dir === null ? ChevronsUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
      className={cn('font-medium', right && 'text-right')}
    >
      <button
        type="button"
        onClick={onSort}
        className={cn('inline-flex h-11 items-center gap-1 whitespace-nowrap px-4 hover:text-ink', dir && 'text-ink')}
      >
        {label}
        <Icon className="size-3.5" aria-hidden />
      </button>
    </th>
  );
}
