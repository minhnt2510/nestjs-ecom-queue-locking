import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import clsx from 'clsx';
import { useAuth } from '../auth/AuthContext';
import { Button } from './ui/Button';

export function AppShell() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-svh flex-col">
      <nav className="nav">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-8 px-6">
          <a href="/" className="wordmark">
            atelier
          </a>
          <div className="flex items-center gap-6">
            {user?.roleId === 1 && (
              <NavLink
                to="/users"
                className={({ isActive }) =>
                  clsx(
                    'eyebrow transition-colors hover:text-accent',
                    isActive && 'text-accent',
                  )
                }
              >
                người dùng
              </NavLink>
            )}
            <span className="eyebrow hidden sm:block">{user?.email}</span>
            <Button
              variant="ghost"
              loading={loggingOut}
              onClick={handleLogout}
            >
              đăng xuất
            </Button>
          </div>
        </div>
      </nav>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="hairline-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-baseline justify-between gap-2 px-6 py-8">
          <span className="eyebrow">© 2026 atelier — khóa luận tốt nghiệp</span>
          <span className="eyebrow">nestjs · prisma · react</span>
        </div>
      </footer>
    </div>
  );
}
