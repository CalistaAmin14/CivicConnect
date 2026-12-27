import { NavLink, Outlet } from 'react-router';
import { useCurrentUser } from '../../hooks/useAuth.js';
import { useAdminIssues } from '../../hooks/useAdmin.js';

const tabClasses = ({ isActive }) =>
  [
    'relative whitespace-nowrap px-2.5 py-3 font-semibold hover:text-ink sm:px-3',
    // The active tab is underlined like a road marking
    isActive ? 'text-ink after:absolute after:inset-x-2.5 after:bottom-0 sm:after:inset-x-3 after:h-1 after:rounded-t after:bg-marking' : 'text-ink-muted',
  ].join(' ');

// The heading and tabs shared by the three admin pages.
export default function AdminLayout() {
  const { data: user } = useCurrentUser();
  // Shares its cache with the review queue's first page, so this costs no extra request there.
  const { data: triage } = useAdminIssues('triage', 1);
  const waiting = triage?.counts.triage ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <h1 className="text-4xl font-extrabold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-ink-muted">Hello, {user.name.split(' ')[0]}. Here&apos;s how the city&apos;s reports are doing.</p>

      {/* On a phone the tabs can be swiped sideways; the scroll bar itself is hidden */}
      <nav
        aria-label="Dashboard sections"
        className="mt-6 -mx-2.5 flex overflow-x-auto overflow-y-hidden border-b border-ink/15 [scrollbar-width:none] sm:mx-0"
      >
        <NavLink to="/admin" end className={tabClasses}>
          Overview
        </NavLink>
        <NavLink to="/admin/review" className={tabClasses}>
          Review queue
          {waiting > 0 && (
            <span className="ml-2 rounded-full bg-asphalt px-2 py-0.5 text-xs font-bold text-white">
              {waiting}
              <span className="sr-only"> waiting</span>
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/departments" className={tabClasses}>
          Departments<span className="hidden sm:inline"> and officers</span>
        </NavLink>
      </nav>

      <div className="mt-8">
        <Outlet />
      </div>
    </div>
  );
}
