import { NavLink, Outlet } from 'react-router-dom';
import clsx from 'clsx';
import {
  BadgePercent,
  BarChart3,
  LayoutDashboard,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Wallet,
  Rss,
} from 'lucide-react';
import { SellerHeader } from './SellerHeader';

const LINKS = [
  { to: '/seller', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/seller/analytics', label: 'Phân tích', icon: BarChart3, end: false },
  { to: '/seller/ai', label: 'Trợ lý AI', icon: Sparkles, end: false },
  { to: '/seller/products', label: 'Sản phẩm', icon: Package, end: false },
  { to: '/seller/posts', label: 'Bảng tin shop', icon: Rss, end: false },
  { to: '/seller/orders', label: 'Đơn hàng', icon: ShoppingBag, end: false },
  { to: '/seller/promotions', label: 'Khuyến mãi', icon: BadgePercent, end: false },
  { to: '/seller/finance', label: 'Tài chính', icon: Wallet, end: false },
  { to: '/seller/reviews', label: 'Đánh giá', icon: Star, end: false },
  { to: '/seller/chat', label: 'Chat', icon: MessageCircle, end: false },
  { to: '/seller/settings', label: 'Cài đặt shop', icon: Settings, end: false },
];

export function SellerLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-paper">
      <SellerHeader />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[220px_1fr]">
          <aside className="rounded-lg bg-white p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-20">
            <p className="label-caps px-3 pb-2 pt-1">Kênh người bán</p>
            <nav className="flex flex-col gap-1" aria-label="Kênh người bán">
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-accent-soft font-semibold text-accent'
                        : 'text-ink-soft hover:bg-paper-emit hover:text-ink',
                    )
                  }
                >
                  <Icon size={16} aria-hidden />
                  {label}
                </NavLink>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 rounded-lg bg-white shadow-[var(--shadow-card)] p-4 md:p-6 min-h-[500px]">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

