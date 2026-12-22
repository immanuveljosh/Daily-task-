import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState } from '@/components/ui/states';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Role } from '@/types';
import { Logo } from './Logo';

export const homeFor = (role: Role) => (role === 'admin' ? '/admin' : '/dashboard');
const isAdminPath = (path: string) => path === '/admin' || path.startsWith('/admin/');

function SessionCheck() {
  const { error, retry } = useAuth();
  return (
    <div className="mx-auto grid min-h-dvh max-w-md place-items-center p-6">
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <div role="status" className="animate-pulse">
          <Logo />
          <span className="sr-only">Loading</span>
        </div>
      )}
    </div>
  );
}

/** Login and sign-up pages. Signed-in people go to the page they wanted, or home. */
export function SignedOutOnly() {
  const { user, loading, error } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (loading || error) return <SessionCheck />;
  if (!user) return <Outlet />;
  const allowed = from && isAdminPath(from.split('?')[0]!) === (user.role === 'admin');
  return <Navigate to={allowed ? from : homeFor(user.role)} replace />;
}

export function RequireRole({ role }: { role: Role }) {
  const { user, loading, error, endReason } = useAuth();
  const { pathname, search } = useLocation();
  if (loading || error) return <SessionCheck />;
  if (!user) {
    // After a deliberate logout, the next person should not land on this page.
    const state = endReason === 'logout' ? null : { from: pathname + search };
    return <Navigate to="/login" state={state} replace />;
  }
  if (user.role !== role) return <NoAccess home={homeFor(user.role)} silent={pathname === '/dashboard'} />;
  // The key gives each account a clean slate if the session changes in another tab.
  return <Outlet key={user.id} />;
}

function NoAccess({ home, silent }: { home: string; silent: boolean }) {
  const toast = useToast();
  useEffect(() => {
    if (!silent) toast('You do not have access to that page.', 'error');
  }, [toast, silent]);
  return <Navigate to={home} replace />;
}
