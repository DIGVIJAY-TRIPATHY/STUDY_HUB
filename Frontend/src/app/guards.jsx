import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useAppConfig } from '@/queries';
import { Button, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { PATHS, homeForRole } from '@/config/paths';
import ForbiddenPage from '@/pages/shared/ForbiddenPage';

function FullPageSpinner() {
  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
      <Spinner label="Loading StudyHub" />
    </div>
  );
}

/** Requires a signed-in, active user. */
export function RequireAuth() {
  const { user, status, error, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'error') {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <ErrorState error={error} onRetry={retry} title="Couldn’t start StudyHub" />
      </div>
    );
  }
  if (!user) return <Navigate to={PATHS.signIn} replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Role-based access. UX only — the API enforces the same rules (authorizeRoles middleware). */
export function RequireRole({ roles }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (roles.includes(user.role)) return <Outlet />;
  // Staff landing on "/" are sent to their own home instead of an error.
  if (pathname === '/') return <Navigate to={homeForRole(user.role)} replace />;
  return <ForbiddenPage />;
}

/** Optional modules (Campus services) are hidden unless enabled in Settings → Modules. */
export function RequireModule({ module }) {
  const config = useAppConfig();
  if (config.isPending) return <Spinner />;
  if (config.data?.modules?.[module]) return <Outlet />;
  return (
    <EmptyState
      icon="lock"
      title="This service isn’t enabled"
      description="Your institution hasn’t turned on Campus services yet."
      action={<Button onClick={() => window.history.back()}>Go back</Button>}
    />
  );
}

/** Sign-in page is only for signed-out users. */
export function RedirectIfAuthenticated() {
  const { user, status } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (user) return <Navigate to={homeForRole(user.role)} replace />;
  return <Outlet />;
}
