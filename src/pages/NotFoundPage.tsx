import { Link } from 'react-router';
import { Logo } from '@/components/layout/Logo';
import { buttonClass } from '@/components/ui/Button';

export const NotFoundPage = () => (
  <main className="grid min-h-dvh place-content-center justify-items-center gap-3 p-6 text-center">
    <Logo />
    <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
    <p className="text-muted">The address may be mistyped, or the page has moved.</p>
    <Link to="/" className={buttonClass('primary', 'md', 'mt-3')}>
      Go to your home page
    </Link>
  </main>
);
