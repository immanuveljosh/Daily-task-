import { LogOut, Moon, Sun, type LucideIcon } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/states';
import { useAuth, useUser } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match this path only, not the pages under it. */
  end?: boolean;
}

export const SkipLink = () => (
  <a
    href="#main"
    className="fixed left-4 top-4 z-50 -translate-y-24 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white focus:translate-y-0"
  >
    Skip to content
  </a>
);

/** The page area. Moves focus and scroll to the top on navigation, as a page load would. */
export function Main({ className }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <main ref={ref} id="main" tabIndex={-1} className={cn('mx-auto w-full px-4 py-5 sm:px-6 lg:py-8', className)}>
      <Suspense fallback={<Skeleton heights={[40, 120, 280]} />}>
        <Outlet />
      </Suspense>
    </main>
  );
}

export function ThemeToggle() {
  const { theme } = useUser();
  const { updateProfile } = useAuth();
  const toast = useToast();
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => updateProfile({ theme: next }).catch((e: Error) => toast(e.message, 'error'))}
    >
      <Icon className="size-5" aria-hidden />
    </Button>
  );
}

export function LogoutButton({ className, iconOnly }: { className?: string; iconOnly?: boolean }) {
  const { logout } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      size={iconOnly ? 'icon' : 'md'}
      className={className}
      loading={busy}
      aria-label={iconOnly ? 'Log out' : undefined}
      title={iconOnly ? 'Log out' : undefined}
      onClick={async () => {
        setBusy(true);
        try {
          await logout();
        } catch (e) {
          setBusy(false);
          toast((e as Error).message, 'error');
        }
      }}
    >
      {!busy && <LogOut className="size-5" aria-hidden />}
      {!iconOnly && 'Log out'}
    </Button>
  );
}

export const bottomNavClass =
  'fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden';

export const bottomItemClass = (active: boolean) =>
  cn(
    'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium',
    active ? 'text-brand-ink' : 'text-muted',
  );

export const BottomLink = ({ to, label, icon: Icon, end }: NavItem) => (
  <NavLink to={to} end={end} className={({ isActive }) => bottomItemClass(isActive)}>
    <Icon className="size-5.5" aria-hidden />
    {label}
  </NavLink>
);
