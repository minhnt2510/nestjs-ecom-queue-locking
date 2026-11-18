import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PORTALS, portalOfPath } from '@/features/auth/constants/portals';
import { useAuth } from '@/features/auth/context/AuthContext';

export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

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

  return <Outlet />;
}
