import { Navigate, Outlet, useLocation } from 'react-router';
import { useCurrentUser } from '../hooks/useAuth.js';
import PageStatus from './PageStatus.jsx';

// Only for logged-in users. Pass roles={['admin']} to restrict further.
export function ProtectedRoute({ roles }) {
  const { data: user, isPending, isError } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <PageStatus>Loading…</PageStatus>;
  if (isError) {
    return (
      <PageStatus>
        Can&apos;t reach the server right now. Check that the API is running, then refresh the
        page.
      </PageStatus>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) {
    return <PageStatus>Your account doesn&apos;t have access to this page.</PageStatus>;
  }
  return <Outlet />;
}

// Login and register pages: a logged-in user goes straight to their dashboard.
export function GuestOnlyRoute() {
  const { data: user, isPending } = useCurrentUser();

  if (isPending) return <PageStatus>Loading…</PageStatus>;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
