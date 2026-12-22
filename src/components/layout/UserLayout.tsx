import {
  CalendarDays,
  ChartColumn,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Menu,
  NotebookText,
  Plus,
  Settings,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { buttonClass } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useUser } from '@/context/AuthContext';
import { cn } from '@/lib/cn';
import { Logo } from './Logo';
import { bottomItemClass, BottomLink, bottomNavClass, LogoutButton, Main, SkipLink, ThemeToggle, type NavItem } from './shell';

const dashboard: NavItem = { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard };
const checklist: NavItem = { to: '/checklist', label: 'Checklist', icon: ListChecks };
const journal: NavItem = { to: '/journal', label: 'Journal', icon: NotebookText };
const more: NavItem[] = [
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/reports', label: 'Reports', icon: ChartColumn },
  { to: '/score', label: 'Score', icon: Gauge },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const SideLink = ({ to, label, icon: Icon, onClick }: NavItem & { onClick?: () => void }) => (
  <NavLink
    to={to}
    onClick={onClick}
    className={({ isActive }) =>
      cn(
        'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors lg:h-10',
        isActive ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-sunken hover:text-ink',
      )
    }
  >
    <Icon className="size-5" aria-hidden />
    {label}
  </NavLink>
);

export function UserLayout() {
  const user = useUser();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);
  const inMore = more.some((i) => pathname.startsWith(i.to));

  return (
    <div className="min-h-dvh lg:pl-60">
      <SkipLink />

      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-surface p-4 lg:flex">
        <Link to="/dashboard" className="mb-6 rounded-lg px-1" aria-label="Rulebook, go to dashboard">
          <Logo />
        </Link>
        <Link to="/trades/new" className={buttonClass('primary', 'md', 'mb-5')}>
          <Plus className="size-4" aria-hidden />
          Add entry
        </Link>
        <nav aria-label="Main" className="space-y-1">
          {[dashboard, checklist, journal, ...more].map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div className="mt-auto border-t pt-3">
          <p className="truncate px-1 text-sm font-medium">{user.name}</p>
          <p className="truncate px-1 text-xs text-muted">{user.email}</p>
          <div className="mt-2 flex items-center justify-between">
            <LogoutButton className="-ml-2" />
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <header className="flex h-14 items-center justify-between border-b bg-surface pl-4 pr-2 lg:hidden">
        <Link to="/dashboard" aria-label="Rulebook, go to dashboard">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>

      <Main className="max-w-6xl pb-28 lg:px-8 lg:pb-12" />

      <nav aria-label="Main" className={bottomNavClass}>
        <BottomLink {...dashboard} label="Home" />
        <BottomLink {...checklist} />
        <Link to="/trades/new" className={bottomItemClass(pathname === '/trades/new')}>
          <span className="grid size-9 place-items-center rounded-full bg-brand text-white">
            <Plus className="size-5" aria-hidden />
          </span>
          <span className="sr-only">Add entry</span>
        </Link>
        <BottomLink {...journal} />
        <button type="button" onClick={() => setMenuOpen(true)} className={bottomItemClass(inMore)}>
          <Menu className="size-5.5" aria-hidden />
          More
        </button>
      </nav>

      {menuOpen && (
        <Dialog title="More" onClose={() => setMenuOpen(false)}>
          <nav aria-label="More pages" className="space-y-1">
            {more.map((item) => (
              <SideLink key={item.to} {...item} onClick={() => setMenuOpen(false)} />
            ))}
          </nav>
          <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
            <span className="min-w-0 truncate px-1 text-sm text-muted">{user.email}</span>
            <LogoutButton />
          </div>
        </Dialog>
      )}
    </div>
  );
}
