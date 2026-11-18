import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PORTALS, portalOfPath } from '@/features/auth/constants/portals';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getRoleName, type RoleName } from '@/features/auth/constants/roles';

/** Gate navigation by the backend role name; API authorization stays on the server. */
export function RequireRole({ roles }: { roles: RoleName[] }) {
  const { user, status } = useAuth();
  const location = useLocation();
  const role = getRoleName(user?.role);

  if (status === 'loading') {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <span
          style={{
            width: '1.5rem',
            height: '1.5rem',
            border: '2px solid var(--line-strong)',
            borderTopColor: 'var(--accent)',
            borderRadius: '50%',
            animation: 'spin 0.7s linear infinite',
          }}
        />
      </div>
    );
  }

  if (status === 'guest') {
    return (
      <Navigate
        to={PORTALS[portalOfPath(location.pathname)].loginPath}
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  if (!role || !roles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
