import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  CircleDollarSign,
  Package,
  ShoppingBag,
  Store,
  Users,
  Megaphone,
} from 'lucide-react';
import {
  useManageProductControllerFindAll,
  useSellerOrderControllerFindAllManage,
  useUserControllerFindAll,
} from '../../api/hooks';
import {
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '../../lib/format';
import {
  buildRevenueSeries,
  RevenueBars,
} from '../../components/RevenueBars';

export function AdminDashboardPage() {
  const usersQuery = useUserControllerFindAll({
    query: { select: (res) => res.data },
  });
  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });
  const ordersQuery = useSellerOrderControllerFindAllManage({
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

  const pendingProducts = products.filter(
    (p) => (p as any).moderationStatus === 'PENDING',
  ).length;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const newSellers = users.filter(
    (u) => u.roleId === 2 && new Date(u.createdAt) >= sevenDaysAgo,
  ).length;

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Bảng điều khiển quản trị</h1>
          <p className="text-sm text-ink-soft">Tổng quan toàn hệ thống sàn</p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/admin/notifications"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            <Megaphone size={16} aria-hidden />
            Gửi thông báo hệ thống
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="group flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line transition-all hover:shadow-md hover:ring-accent"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-paper-emit p-3 text-accent transition-colors group-hover:bg-accent group-hover:text-white">
                <stat.icon size={24} strokeWidth={1.5} aria-hidden />
              </div>
              <div>
                <p className="text-sm font-medium text-ink-soft">
                  {stat.label}
                </p>
                <p className="tnum mt-1 text-2xl font-bold text-ink">
                  {stat.value}
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs font-medium text-ink-soft">
              {stat.sub}
            </p>
          </Link>
        ))}
      </div>

      {/* Action items + Revenue chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
          <h2 className="text-lg font-bold text-ink">Cần xử lý</h2>
          <div className="mt-4 space-y-4">
            <Link
              to="/admin/products?status=PENDING"
              className="flex items-center justify-between p-4 rounded-xl border border-line hover:border-accent hover:bg-paper-emit transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                  <Package size={20} />
                </div>
                <div>
                  <p className="font-semibold text-ink">Sản phẩm chờ duyệt</p>
                  <p className="text-sm text-ink-soft">Sản phẩm mới đăng bởi người bán</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xl font-bold text-amber-600">{pendingProducts}</span>
                <ArrowRight size={16} className="text-ink-soft" />
              </div>
            </Link>

            <Link
              to="/admin/shops?tab=new"
              className="flex items-center justify-between p-4 rounded-xl border border-line hover:border-accent hover:bg-paper-emit transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                  <Store size={20} />
                </div>
                <div>
                  <p className="font-semibold text-ink">Người bán mới</p>
                  <p className="text-sm text-ink-soft">Cửa hàng mới đăng ký (7 ngày)</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xl font-bold text-blue-600">{newSellers}</span>
                <ArrowRight size={16} className="text-ink-soft" />
              </div>
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
          <RevenueBars data={buildRevenueSeries(orders)} />
        </div>
      </div>

      {/* Recent orders + Top products */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        {/* Đơn gần đây */}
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

        {/* Top sản phẩm */}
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
