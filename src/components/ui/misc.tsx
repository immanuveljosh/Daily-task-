import { useEffect, useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-xl border bg-surface', className)}>{children}</section>;
}

export function CardHeader({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Rulebook`;
  }, [title]);
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

type Tone = 'neutral' | 'profit' | 'loss' | 'warn' | 'brand';
const tones: Record<Tone, string> = {
  neutral: 'bg-sunken text-ink',
  profit: 'bg-profit-soft text-profit',
  loss: 'bg-loss-soft text-loss',
  warn: 'bg-warn-soft text-warn',
  brand: 'bg-brand-soft text-brand-ink',
};

export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium [&_svg]:size-3.5',
      tones[tone],
    )}
  >
    {children}
  </span>
);

export function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="grid h-10 w-12 shrink-0 place-items-center rounded-lg disabled:opacity-50"
    >
      <span className={cn('flex h-6 w-11 rounded-full p-0.5 transition-colors', checked ? 'bg-brand' : 'bg-line-strong')}>
        <span className={cn('size-5 rounded-full bg-white shadow-sm transition-transform', checked && 'translate-x-5')} />
      </span>
    </button>
  );
}

/** A radio group drawn as joined buttons. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="sr-only">{label}</legend>
      <div className="flex rounded-lg bg-sunken p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors lg:h-8',
              'has-focus-visible:outline-2 has-focus-visible:outline-brand-ink',
              o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={o.value === value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
