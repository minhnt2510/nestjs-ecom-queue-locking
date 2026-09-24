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
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[220px_1fr]">
          <aside className="rounded-sm border border-line/70 bg-white p-2.5 shadow-xs lg:sticky lg:top-20">
            <nav className="flex flex-col gap-0.5" aria-label="Điều hướng người bán">
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2.5 rounded-xs px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors',
                      isActive
                        ? 'bg-accent text-white'
                        : 'text-ink-soft hover:bg-paper-emit hover:text-ink',
                    )
                  }
                >
                  <Icon size={15} aria-hidden />
                  {label}
                </NavLink>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 rounded-sm border border-line/70 bg-white shadow-xs p-5 md:p-7 min-h-[600px]">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

