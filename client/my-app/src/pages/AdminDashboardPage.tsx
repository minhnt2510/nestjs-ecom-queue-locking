import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  CircleDollarSign,
  Package,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import {
  useManageProductControllerFindAll,
  useOrderControllerFindAllManage,
  useUserControllerFindAll,
} from '../api/hooks';
import {
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../lib/format';
import {
  buildRevenueSeries,
  RevenueBars,
} from '../components/RevenueBars';

export function AdminDashboardPage() {
  const usersQuery = useUserControllerFindAll({
    query: { select: (res) => res.data },
  });
  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });
  const ordersQuery = useOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });

  const users = usersQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];

  const sellers = users.filter((u) => u.roleId === 2).length;
  const admins = users.filter((u) => u.roleId === 1).length;

  const sumByStatus = (statuses: string[]) =>
    orders
      .filter((o) => statuses.includes(o.status))
      .reduce(
        (sum, o) =>
          sum +
          o.snapshots.reduce(
            (s, snap) => s + snap.price * snap.quantity,
            0,
          ),
        0,
      );

  const revenue = sumByStatus(['DELIVERED']);
  const pendingRevenue = sumByStatus([
    'PENDING_CONFIRMATION',
    'PENDING_PICKUP',
    'PENDING_DELIVERY',
  ]);

  // Sản phẩm bán chạy — gom theo tên snapshot
  const sales = new Map<string, { qty: number; revenue: number }>();
  for (const order of orders) {
    if (order.status === 'CANCELLED' || order.status === 'RETURNED') continue;
    for (const snap of order.snapshots) {
      const cur = sales.get(snap.productName) ?? { qty: 0, revenue: 0 };
      cur.qty += snap.quantity;
      cur.revenue += snap.price * snap.quantity;
      sales.set(snap.productName, cur);
    }
  }
  const topProducts = [...sales.entries()]
    .sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 6);

  const stats = [
    {
      label: 'Người dùng',
      value: String(users.length),
      sub: `${sellers} người bán · ${admins} admin`,
      icon: Users,
      to: '/users',
    },
    {
      label: 'Sản phẩm',
      value: String(products.length),
      sub: `${products.filter((p) => p.isPublic).length} đang bán`,
      icon: Package,
      to: '/seller/products',
    },
    {
      label: 'Đơn hàng',
      value: String(orders.length),
      sub: `${orders.filter((o) => o.status === 'DELIVERED').length} đã giao`,
      icon: ShoppingBag,
      to: '/seller/orders',
    },
    {
      label: 'Doanh thu đã giao',
      value: formatVND(revenue),
      sub: `Đang chờ: ${formatVND(pendingRevenue)}`,
      icon: CircleDollarSign,
      to: '/seller/orders',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">Bảng điều khiển quản trị</h1>
        <span className="text-sm text-ink-soft">
          Tổng quan toàn hệ thống sàn
        </span>
        <Link
          to="/admin/catalog"
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Danh mục &amp; Thương hiệu
          <ArrowRight size={14} aria-hidden />
        </Link>
      </div>

      {/* stats */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, sub, icon: Icon, to }) => (
          <Link
            key={label}
            to={to}
            className="group rounded-lg bg-white p-4 shadow-[var(--shadow-card)] transition-colors hover:border hover:border-line-strong"
          >
            <div className="flex items-center justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent">
                <Icon size={17} aria-hidden />
              </span>
              <ArrowRight
                size={14}
                className="text-ink-soft opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            </div>
            <p className="tnum mt-3 text-2xl font-extrabold text-ink">{value}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{sub ?? label}</p>
          </Link>
        ))}
      </div>

      {/* biểu đồ doanh thu */}
      <div className="mt-4">
        <RevenueBars data={buildRevenueSeries(orders)} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        {/* đơn gần đây */}
        <div className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-bold text-ink">Đơn hàng gần đây</h2>
            <Link
              to="/seller/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
            >
              Xem tất cả <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
          {ordersQuery.isPending ? (
            <p className="p-8 text-sm text-ink-soft">Đang tải…</p>
          ) : orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-soft">
              Chưa có đơn hàng nào.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {orders.slice(0, 8).map((order) => {
                const total = order.snapshots.reduce(
                  (s, snap) => s + snap.price * snap.quantity,
                  0,
                );
                return (
                  <li key={order.id}>
                    <Link
                      to="/seller/orders"
                      className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-paper-emit"
                    >
                      <div className="min-w-0">
                        <p className="tnum text-sm font-semibold text-ink">
                          #{order.id}
                          <span className="ml-2 font-normal text-ink-soft">
                            {order.user?.name ?? 'Khách'}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {order.snapshots.reduce(
                            (s, snap) => s + snap.quantity,
                            0,
                          )}{' '}
                          sản phẩm
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={clsx(
                            'badge',
                            orderStatusClass(order.status),
                          )}
                        >
                          {orderStatusLabel(order.status)}
                        </span>
                        <span className="tnum text-sm font-bold text-ink">
                          {formatVND(total)}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* top sản phẩm */}
        <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2">
            <Store size={15} className="text-accent" aria-hidden />
            <h2 className="text-sm font-bold text-ink">Sản phẩm bán chạy</h2>
          </div>
          {topProducts.length === 0 ? (
            <p className="mt-4 text-center text-sm text-ink-soft">
              Chưa có dữ liệu bán hàng.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {topProducts.map(([name, stat], index) => (
                <li key={name} className="flex items-center gap-3">
                  <span className="tnum grid h-7 w-7 flex-shrink-0 place-items-center rounded-full bg-paper-emit text-xs font-bold text-ink-soft">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {name}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {stat.qty} đã bán · {formatVND(stat.revenue)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
