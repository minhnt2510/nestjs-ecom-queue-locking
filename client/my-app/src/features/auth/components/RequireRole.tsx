import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { getRoleName, type RoleName } from '../lib/roles';

/** Gate navigation by the backend role name; API authorization stays on the server. */
export function RequireRole({ roles }: { roles: RoleName[] }) {
  const { user, status } = useAuth();
  const role = getRoleName(user?.role?.name);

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
    return <Navigate to="/login" replace />;
  }

  if (!role || !roles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
