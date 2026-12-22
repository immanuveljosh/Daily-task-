import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './misc';

export const StatCard = ({
  label,
  value,
  note,
  className,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  className?: string;
}) => (
  <Card className={cn('min-w-0 p-4', className)}>
    <p className="text-sm text-muted">{label}</p>
    <p className="mt-1 truncate text-2xl font-semibold tracking-tight">{value}</p>
    {note && <p className="mt-1 text-xs text-muted">{note}</p>}
  </Card>
);
