import { Logo } from './Logo';

/** Shown instead of the app until the Supabase settings are filled in. */
export const SetupNeeded = () => (
  <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 p-6">
    <Logo />
    <div className="rounded-xl border bg-surface p-5 sm:p-7">
      <h1 className="text-xl font-semibold">Connect Supabase to start</h1>
      <p className="mt-2 text-sm text-muted">The app has no database yet. These two settings are missing:</p>
      <ul className="mt-3 space-y-1 text-sm font-medium">
        <li>VITE_SUPABASE_URL</li>
        <li>VITE_SUPABASE_PUBLISHABLE_KEY</li>
      </ul>
      <p className="mt-3 text-sm text-muted">
        On this computer, copy .env.example to .env.local, fill it in and restart. On Vercel, add them under
        Environment Variables and deploy again. The README explains each step.
      </p>
    </div>
  </main>
);
