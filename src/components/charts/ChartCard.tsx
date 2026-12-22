import { ChartColumn, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/misc';
import { cn } from '@/lib/cn';

export interface TableColumn<T> {
  label: string;
  value: (row: T) => ReactNode;
  right?: boolean;
}

interface Props<T> {
  title: string;
  note?: ReactNode;
  rows: T[];
  rowKey: (row: T) => string;
  columns: TableColumn<T>[];
  empty: string;
  children: ReactNode;
  className?: string;
}

/** A chart that can switch to a plain table, so no value depends on hovering or on colour. */
export function ChartCard<T>({ title, note, rows, rowKey, columns, empty, children, className }: Props<T>) {
  const [table, setTable] = useState(false);
  const Icon = table ? ChartColumn : Table2;
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader
        title={title}
        note={note}
        action={
          rows.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 -mt-1"
              onClick={() => setTable((t) => !t)}
              aria-label={`Show ${title} as a ${table ? 'chart' : 'table'}`}
            >
              <Icon className="size-4" aria-hidden />
              {table ? 'Chart' : 'Table'}
            </Button>
          )
        }
      />
      {rows.length === 0 ? (
        <p className="px-4 py-12 text-center text-sm text-muted">{empty}</p>
      ) : table ? (
        <div className="m-4 max-h-80 overflow-auto sm:mx-5" tabIndex={0} role="region" aria-label={`${title}, table`}>
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface text-muted">
              <tr>
                {columns.map((c) => (
                  <th key={c.label} scope="col" className={cn('px-2 py-2 font-medium', c.right && 'text-right')}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y border-t">
              {rows.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((c) => (
                    <td key={c.label} className={cn('px-2 py-2', c.right && 'text-right tabular-nums')}>
                      {c.value(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-4 sm:px-5">{children}</div>
      )}
    </Card>
  );
}
