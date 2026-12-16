import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../features/auth/useSession';

/**
 * UX layer only: waits for the session to resolve, then redirects to /login.
 * Row Level Security in the database is the real access boundary.
 */
export function AuthGuard() {
  const { session, loading } = useSession();
  const location = useLocation();

  if (loading) {
    return (
      <div
        role="status"
        className="flex min-h-dvh items-center justify-center text-[17px] text-ink-muted"
      >
        Loading…
      </div>
    );
  }

  if (!session) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}
