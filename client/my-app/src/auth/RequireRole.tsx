import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

/** Chặn route theo role — roleId của ADMIN=1, SELLER=2, USER=3. */
export function RequireRole({ roles }: { roles: number[] }) {
  const { user, status } = useAuth();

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

  if (!user || !roles.includes(user.roleId)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
