import { NavLink, Outlet } from 'react-router-dom';
import clsx from 'clsx';
import { LayoutDashboard, ShieldCheck, Store, Tags, Users, Wallet, Shield, ShoppingBag, Megaphone, ShieldAlert, Cog, Award, Undo2, CreditCard, Scale } from 'lucide-react';

const LINKS = [
  { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Đơn hàng', icon: ShoppingBag, end: false },
  { to: '/admin/returns', label: 'Khiếu nại trả hàng', icon: Undo2, end: false },
  { to: '/admin/risk', label: 'Rủi ro COD', icon: ShieldAlert, end: false },
  { to: '/admin/users', label: 'Người dùng', icon: Users, end: false },
  { to: '/admin/catalog', label: 'Danh mục & Thương hiệu', icon: Tags, end: false },
  { to: '/admin/withdrawals', label: 'Rút tiền', icon: Wallet, end: false },
  { to: '/admin/payments', label: 'Thanh toán VNPAY', icon: CreditCard, end: false },
  { to: '/admin/reconciliation', label: 'Đối soát', icon: Scale, end: false },
  { to: '/admin/moderation', label: 'Kiểm duyệt', icon: ShieldCheck, end: false },
  { to: '/admin/campaigns', label: 'Chiến dịch sàn', icon: Megaphone, end: false },
  { to: '/admin/notifications', label: 'Thông báo', icon: Megaphone, end: false },
  { to: '/admin/shops', label: 'Quản lý Shops', icon: Store, end: false },
  { to: '/admin/curators', label: 'Curator', icon: Award, end: false },
  { to: '/admin/roles', label: 'Vai trò & Quyền', icon: Shield, end: false },
  { to: '/admin/jobs', label: 'Công việc nền', icon: Cog, end: false },
];

export function AdminLayout() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="rounded-lg bg-white p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-32">
          <p className="label-caps px-3 pb-2 pt-1">Quản trị hệ thống</p>
          <nav className="flex flex-col gap-1" aria-label="Quản trị hệ thống">
            {LINKS.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-ink-soft hover:bg-paper-emit hover:text-ink')}><Icon size={16} aria-hidden />{label}</NavLink>)}
          </nav>
        </aside>

        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
