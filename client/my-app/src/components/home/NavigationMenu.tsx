import { NavLink, Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import clsx from 'clsx';

const NAV_LINKS: Array<{
  to: string;
  label: string;
  end?: boolean;
}> = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/products', label: 'Bộ Sưu Tập' },
  { to: '/feed', label: 'Bảng Tin Thương Hiệu' },
  { to: '/shops', label: 'Thương Hiệu' },
  { to: '/explore', label: 'Khám Phá' },
  { to: '/events/flash-sale', label: 'Flash Sale' },
  { to: '/events/voucher', label: 'Đặc Quyền' },
];

export function NavigationMenu() {
  return (
    <div className="hidden md:block border-t border-line/20 bg-paper">
      <div className="mx-auto flex max-w-7xl items-center px-4">
        {/* Left: DANH MỤC SẢN PHẨM — width w-[240px] aligned with Logo */}
        <Link
          to="/products"
          className="w-[240px] shrink-0 flex items-center gap-2.5 bg-accent px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wider hover:bg-accent-strong transition-colors"
        >
          <Menu size={16} aria-hidden />
          Danh Mục Sản Phẩm
        </Link>

        {/* Right: Nav items on the same horizontal row */}
        <nav className="flex items-center ml-2" aria-label="Điều hướng chính">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                clsx(
                  'relative px-4 py-2.5 text-sm font-semibold transition-colors',
                  isActive
                    ? 'text-accent after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:bg-accent after:rounded-full'
                    : 'text-ink-soft hover:text-ink',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
