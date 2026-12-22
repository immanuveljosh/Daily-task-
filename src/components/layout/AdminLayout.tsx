import { Activity, Gauge, LayoutDashboard, Settings, Users } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { Badge } from '@/components/ui/misc';
import { cn } from '@/lib/cn';
import { Logo } from './Logo';
import { BottomLink, bottomNavClass, LogoutButton, Main, SkipLink, ThemeToggle, type NavItem } from './shell';

const items: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/scores', label: 'Scores', icon: Gauge },
  { to: '/admin/activity', label: 'Activity', icon: Activity },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

/** Admin pages use a top bar with tabs instead of the traders' sidebar. */
export function AdminLayout() {
  return (
    <div className="min-h-dvh">
      <SkipLink />
      <header className="border-b bg-surface lg:sticky lg:top-0 lg:z-20">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 pl-4 pr-2 sm:px-6 lg:h-16">
          <Link to="/admin" className="flex items-center gap-2.5" aria-label="Rulebook admin, go to overview">
            <Logo />
            <Badge tone="brand">Admin</Badge>
          </Link>
          <nav aria-label="Admin" className="ml-6 hidden self-stretch lg:flex">
            {items.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center border-b-2 px-4 text-sm font-medium',
                    isActive ? 'border-brand text-brand-ink' : 'border-transparent text-muted hover:text-ink',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex">
            <ThemeToggle />
            <LogoutButton iconOnly />
          </div>
        </div>
      </header>
      <Main className="max-w-6xl pb-28 lg:pb-12" />
      <nav aria-label="Admin" className={bottomNavClass}>
        {items.map((item) => (
          <BottomLink key={item.to} {...item} />
        ))}
      </nav>
    </div>
  );
}
