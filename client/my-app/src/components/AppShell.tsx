import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import clsx from 'clsx';
import { LogOut } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Button } from './ui/Button';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'eyebrow transition-colors hover:text-accent',
    isActive && 'text-accent',
  );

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
          <div className="flex items-center gap-3 sm:gap-6">
            {user?.roleId === 1 && (
              <NavLink to="/users" className={navLinkClass}>
                người dùng
              </NavLink>
            )}
            <NavLink to="/" end className={navLinkClass}>
              trang chủ
            </NavLink>
            <NavLink to="/products" className={navLinkClass}>
              sản phẩm
            </NavLink>
            <NavLink to="/cart" className={navLinkClass}>
              giỏ hàng
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              đơn hàng
            </NavLink>
            <span className="eyebrow hidden md:block">{user?.email}</span>
            <Button
              variant="ghost"
              className="px-3 sm:px-6"
              loading={loggingOut}
              onClick={handleLogout}
            >
              <LogOut size={16} className="sm:hidden" aria-hidden />
              <span className="hidden sm:inline">đăng xuất</span>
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
