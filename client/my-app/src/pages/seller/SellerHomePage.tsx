import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  Package,
  ShoppingBag,
  TriangleAlert,
} from 'lucide-react';
import {
  useManageProductControllerFindAll,
  useOrderControllerFindAllManage,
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

function hasLowStock(skus: Array<{ stock: number }>): boolean {
  return skus.some((sku) => sku.stock <= 5);
}

export function SellerHomePage() {
  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });
  const ordersQuery = useOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });

  const products = productsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];

  const orderTotal = (statuses: string[]) =>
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

  const revenue = orderTotal(['DELIVERED']);
  const pendingRevenue = orderTotal([
    'PENDING_CONFIRMATION',
    'PENDING_PICKUP',
    'PENDING_DELIVERY',
  ]);
  const lowStockCount = products.filter(
    (p) => p.isPublic && hasLowStock(p.skus),
  ).length;

  const stats = [
    {
      label: 'Sản phẩm đang bán',
      value: String(products.filter((p) => p.isPublic).length),
      icon: Package,
      to: '/seller/products',
    },
    {
      label: 'Đơn hàng',
      value: String(orders.length),
      icon: ShoppingBag,
      to: '/seller/orders',
    },
    {
      label: 'Doanh thu đã giao',
      value: formatVND(revenue),
      icon: CircleDollarSign,
      to: '/seller/orders',
    },
    {
      label: 'Tồn kho thấp (≤5)',
      value: String(lowStockCount),
      icon: TriangleAlert,
      to: '/seller/products',
      alert: lowStockCount > 0,
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="page-title">Tổng quan cửa hàng</h1>
          <span className="text-sm text-ink-soft">
            Quản lý sản phẩm, đơn hàng và doanh thu
          </span>
        </div>
        <Link
          to="/seller/analytics"
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-accent shadow-xs transition-colors hover:bg-paper-emit"
        >
          <BarChart3 size={14} aria-hidden />
          Phân tích chi tiết
          <ArrowRight size={13} aria-hidden />
        </Link>
      </div>

      {/* stats */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, to, alert }) => (
          <Link
            key={label}
            to={to}
            className="group rounded-lg bg-white p-4 shadow-[var(--shadow-card)] transition-colors hover:border hover:border-line-strong"
          >
            <div className="flex items-center justify-between">
              <span
                className={clsx(
                  'grid h-9 w-9 place-items-center rounded-full',
                  alert ? 'bg-error/10 text-error' : 'bg-accent-soft text-accent',
                )}
              >
                <Icon size={17} aria-hidden />
              </span>
              <ArrowRight
                size={14}
                className="text-ink-soft opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            </div>
            <p className="tnum mt-3 text-2xl font-extrabold text-ink">{value}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{label}</p>
          </Link>
        ))}
      </div>

      {/* biểu đồ doanh thu */}
      <div className="mt-4">
        <RevenueBars data={buildRevenueSeries(orders)} />
      </div>

      {/* revenue + recent orders */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Doanh thu đang chờ
          </p>
          <p className="tnum mt-2 text-3xl font-extrabold text-accent">
            {formatVND(pendingRevenue)}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Tổng giá trị đơn đang xử lý (chưa giao). Tiền sẽ được ghi nhận khi
            đơn chuyển sang <span className="font-semibold">Đã giao</span>.
          </p>
        </div>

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
              {orders.slice(0, 6).map((order) => {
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
      </div>
    </div>
  );
}
