import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'success' | 'error';
interface Toast {
  id: number;
  tone: Tone;
  message: string;
}

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (message: string, tone: Tone = 'success') => {
      const id = nextId.current++;
      setToasts((t) => [...t.filter((x) => x.message !== message), { id, tone, message }].slice(-3));
      setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2 lg:bottom-6 lg:top-auto"
      >
        {toasts.map(({ id, tone, message }) => {
          const Icon = tone === 'success' ? CircleCheck : CircleAlert;
          return (
            <div
              key={id}
              className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-lg border bg-surface py-1 pl-4 pr-1 text-sm shadow-lg"
            >
              <Icon className={cn('size-5 shrink-0', tone === 'success' ? 'text-profit' : 'text-loss')} aria-hidden />
              <span className="flex-1 py-2">{message}</span>
              <button
                type="button"
                onClick={() => dismiss(id)}
                aria-label="Dismiss"
                className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside ToastProvider');
  return show;
}
