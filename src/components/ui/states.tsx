import { CircleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

/** Grey blocks shown while a page loads. `heights` are pixel heights, top to bottom. */
export function Skeleton({ heights = [96, 240] }: { heights?: number[] }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading</span>
      {heights.map((height, i) => (
        <div key={i} className="animate-pulse rounded-xl bg-sunken" style={{ height }} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Icon className="size-8 text-muted" strokeWidth={1.5} aria-hidden />
      <p className="mt-3 font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border bg-surface px-4 py-10 text-center">
      <CircleAlert className="size-8 text-loss" strokeWidth={1.5} aria-hidden />
      <p className="mt-3 font-medium">This could not be loaded</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{error.message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function FormError({ message, className }: { message?: string; className?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className={cn('flex gap-2 rounded-lg bg-loss-soft p-3 text-sm text-loss', className)}>
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
