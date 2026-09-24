import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Bell, LogOut, Store, User } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Dropdown, DropdownItem } from '../../components/ui/Dropdown';
import { NotificationDropdown } from '../../components/layout/NotificationDropdown';
import { imageUrl } from '../../lib/format';

export function SellerHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white shadow-[0_2px_8px_rgba(33,29,25,0.08)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link to="/seller" className="group flex items-center gap-2.5" aria-label="L'ATELIER Studio Quản Trị">
            <span className="font-display text-xl font-bold tracking-[0.2em] text-ink uppercase group-hover:text-accent transition-colors">
              L'ATELIER
            </span>
            <span className="text-line-strong text-xs font-light">/</span>
            <span className="text-[11px] font-bold tracking-widest uppercase text-ink-soft/80">
              Studio Quản Trị
            </span>
          </Link>
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-ink-soft hover:text-accent transition-colors"
          >
            <span>Trang mua sắm</span>
            <span aria-hidden>↗</span>
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-ink-soft *:text-ink-soft hover:*:text-accent">
            <NotificationDropdown />
          </div>

          <Dropdown
            trigger={({ open, toggle }) => (
              <button
                className={clsx(
                  'flex items-center gap-2 rounded-sm p-1.5 transition-colors hover:bg-paper-emit',
                  open && 'bg-paper-emit',
                )}
                onClick={toggle}
              >
                {user?.avatar ? (
                  <img src={imageUrl(user.avatar)} alt={user.name} className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                    {(user?.name ?? 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate text-sm font-medium text-ink sm:block">
                  {user?.shopName || user?.name}
                </span>
              </button>
            )}
          >
            {({ close }) => (
              <>
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-sm font-semibold text-ink">
                    {user?.shopName || user?.name || 'Tài khoản'}
                  </p>
                  <p className="truncate text-xs text-ink-soft">{user?.email}</p>
                </div>
                <DropdownItem
                  icon={<User size={15} className="text-ink-soft" />}
                  onClick={() => {
                    close();
                    navigate('/profile');
                  }}
                >
                  Hồ sơ người bán
                </DropdownItem>
                <DropdownItem
                  icon={<Store size={15} className="text-ink-soft" />}
                  onClick={() => {
                    close();
                    navigate('/seller/settings');
                  }}
                >
                  Cài đặt shop
                </DropdownItem>
                <div className="border-t border-line">
                  <DropdownItem
                    icon={<LogOut size={15} className="text-ink-soft" />}
                    className="text-error"
                    onClick={handleLogout}
                  >
                    Đăng xuất
                  </DropdownItem>
                </div>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
