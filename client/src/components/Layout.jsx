import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import Logo from './Logo.jsx';
import PageStatus from './PageStatus.jsx';
import NotificationBell from './NotificationBell.jsx';
import { Button, ButtonLink } from './ui/Button.jsx';
import { useCurrentUser, useLogout } from '../hooks/useAuth.js';

export default function Layout() {
  // A new page starts at the top. (The router keeps the old scroll position otherwise, so
  // sending the report form would open the new report scrolled to its bottom.)
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // in a block: newer browsers return a Promise, which React must not get
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        <Suspense fallback={<PageStatus>Loading…</PageStatus>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="border-t border-ink/10">
        <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-ink-muted">
          CivicConnect helps people report problems on their streets and follow them until
          they&apos;re fixed.
        </div>
      </footer>
    </div>
  );
}

const navLinkClasses = ({ isActive }) =>
  `whitespace-nowrap rounded-md px-1.5 py-2 font-semibold hover:bg-ink/5 sm:px-3 ${isActive ? 'text-sign' : ''}`;

function Header() {
  const { data: user, isPending } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const isCitizen = user?.role === 'citizen';

  const handleLogout = () => {
    logout.mutate(undefined, { onSuccess: () => navigate('/') });
  };

  return (
    <header className="border-b border-ink/10">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight"
        >
          <Logo className="size-8" />
          <span className="hidden sm:inline">CivicConnect</span>
          <span className="sr-only sm:hidden">CivicConnect home</span>
        </Link>

        <nav aria-label="Main" className="flex items-center sm:gap-1.5">
          <NavLink to="/map" className={navLinkClasses}>
            Map
          </NavLink>
          {/* Until we know who is logged in, show neither "Log in" nor the account links */}
          {isPending ? null : user ? (
            <>
              <NavLink to={user.role === 'admin' ? '/admin' : '/dashboard'} className={navLinkClasses}>
                {isCitizen ? 'My reports' : 'Dashboard'}
              </NavLink>
              {isCitizen && (
                <ButtonLink to="/report" size="sm" className="ml-1 px-3 sm:px-3.5">
                  <span>
                    Report<span className="hidden md:inline"> a problem</span>
                  </span>
                </ButtonLink>
              )}
              {/* Only citizens get notifications so far (about their reports and +1s) */}
              {isCitizen && <NotificationBell />}
              <span className="hidden px-2 text-sm text-ink-muted lg:inline">{user.name}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={logout.isPending}
                aria-label="Log out"
                className="px-2.5"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {logout.isPending ? 'Logging out…' : 'Log out'}
                </span>
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClasses}>
                Log in
              </NavLink>
              <ButtonLink to="/register" size="sm" className="ml-1">
                Sign up
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
