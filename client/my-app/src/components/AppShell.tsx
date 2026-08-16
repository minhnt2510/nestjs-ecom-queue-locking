import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  User,
  UserRound,
} from 'lucide-react';
import { useCartControllerGetCart } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { firstImage, formatVND, pickName } from '../lib/format';
import { Button } from './ui/Button';
import { Dropdown, DropdownItem } from './ui/Dropdown';
import { ProductImage } from './ProductImage';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'text-sm font-semibold text-ink-soft transition-colors hover:text-accent',
    isActive && 'text-accent',
  );

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const cartQuery = useCartControllerGetCart({
    query: { select: (res) => res.data },
  });
  const groups = cartQuery.data ?? [];
  const items = groups.flatMap((group) => group.items);
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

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
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-4 px-6">
          <a href="/" className="wordmark">
            atelier
          </a>

          <div className="hidden items-center gap-7 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Trang chủ
            </NavLink>
            <NavLink to="/products" className={navLinkClass}>
              Sản phẩm
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              Đơn hàng
            </NavLink>
            {user?.roleId === 1 && (
              <NavLink to="/users" className={navLinkClass}>
                Người dùng
              </NavLink>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <Dropdown
              trigger={({ open, toggle }) => (
                <button
                  className={clsx(
                    'btn btn--ghost btn--icon',
                    open && 'bg-paper-emit',
                  )}
                  onClick={toggle}
                  aria-label="Xem nhanh giỏ hàng"
                  aria-expanded={open}
                >
                  <ShoppingCart size={18} aria-hidden />
                  {cartCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-paper">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                </button>
              )}
            >
              {({ close }) => (
                <div className="w-80">
                  <p className="hairline-b px-4 py-3 text-xs text-ink-soft">
                    Giỏ hàng · {cartCount} sản phẩm
                  </p>
                  {items.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-ink-soft">
                      Giỏ hàng đang trống
                    </p>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto">
                      {items.slice(0, 5).map((item) => {
                        const name =
                          pickName(item.sku.product.translations) ??
                          item.sku.value;
                        return (
                          <li
                            key={item.id}
                            className="flex items-center gap-3 px-4 py-2.5"
                          >
                            <ProductImage
                              src={firstImage(item.sku.images)}
                              alt={name}
                              className="h-10 w-10 flex-shrink-0 rounded border border-line object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm">{name}</p>
                              <p className="text-xs text-ink-soft">
                                {item.quantity} × {formatVND(item.sku.price)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {items.length > 0 && (
                    <div className="hairline-t flex items-center justify-between gap-4 px-4 py-3">
                      <span className="font-mono text-sm font-semibold">
                        {formatVND(
                          items.reduce(
                            (sum, i) => sum + i.quantity * i.sku.price,
                            0,
                          ),
                        )}
                      </span>
                      <Button
                        variant="ghost"
                        className="px-4"
                        onClick={() => {
                          close();
                          navigate('/cart');
                        }}
                      >
                        Xem giỏ hàng
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </Dropdown>

            <Dropdown
              trigger={({ open, toggle }) => (
                <button
                  className={clsx(
                    'btn btn--ghost btn--icon',
                    open && 'bg-paper-emit',
                  )}
                  onClick={toggle}
                  aria-label="Menu tài khoản"
                  aria-expanded={open}
                >
                  <UserRound size={18} aria-hidden />
                </button>
              )}
            >
              {({ close }) => (
                <>
                  <div className="hairline-b px-4 py-3">
                    <p className="truncate text-sm font-semibold">
                      {user?.name || 'Tài khoản'}
                    </p>
                    <p className="truncate text-xs text-ink-soft">
                      {user?.email}
                    </p>
                  </div>
                  <DropdownItem
                    icon={<User size={16} className="text-ink-soft" aria-hidden />}
                    onClick={() => {
                      close();
                      navigate('/profile');
                    }}
                  >
                    Tài khoản của tôi
                  </DropdownItem>
                  <DropdownItem
                    icon={<Package size={16} className="text-ink-soft" aria-hidden />}
                    onClick={() => {
                      close();
                      navigate('/orders');
                    }}
                  >
                    Đơn mua
                  </DropdownItem>
                  <div className="hairline-t">
                    <DropdownItem
                      icon={<LogOut size={16} className="text-ink-soft" aria-hidden />}
                      className="text-error"
                      onClick={handleLogout}
                    >
                      Đăng xuất
                    </DropdownItem>
                  </div>
                </>
              )}
            </Dropdown>

            <Dropdown
              align="left"
              className="md:hidden"
              trigger={({ open, toggle }) => (
                <button
                  className={clsx(
                    'btn btn--ghost btn--icon',
                    open && 'bg-paper-emit',
                  )}
                  onClick={toggle}
                  aria-label="Menu điều hướng"
                  aria-expanded={open}
                >
                  <Menu size={18} aria-hidden />
                </button>
              )}
            >
              {({ close }) => (
                <>
                  <DropdownItem onClick={() => { close(); navigate('/'); }}>
                    Trang chủ
                  </DropdownItem>
                  <DropdownItem onClick={() => { close(); navigate('/products'); }}>
                    Sản phẩm
                  </DropdownItem>
                  <DropdownItem onClick={() => { close(); navigate('/orders'); }}>
                    Đơn hàng
                  </DropdownItem>
                  {user?.roleId === 1 && (
                    <DropdownItem onClick={() => { close(); navigate('/users'); }}>
                      Người dùng
                    </DropdownItem>
                  )}
                </>
              )}
            </Dropdown>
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
