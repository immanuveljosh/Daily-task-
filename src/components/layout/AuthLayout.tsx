import { useEffect, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import { Logo } from './Logo';

export const AuthLayout = () => (
  <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center">
    <Logo />
    <div className="mt-6 w-full max-w-md">
      <Outlet />
    </div>
  </main>
);

export function AuthCard({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Rulebook`;
  }, [title]);
  return (
    <div className="rounded-xl border bg-surface p-5 sm:p-7">
      <h1 className="text-xl font-semibold">{title}</h1>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}

export const linkClass = 'font-medium text-brand-ink underline-offset-4 hover:underline';
