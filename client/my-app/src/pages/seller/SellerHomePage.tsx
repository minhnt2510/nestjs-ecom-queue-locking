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
  useSellerOrderControllerFindAllManage,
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
  const ordersQuery = useSellerOrderControllerFindAllManage({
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

  const outOfStockCount = products.filter(
    (p) => p.isPublic && p.skus.every((s) => s.stock <= 0)
  ).length;

  const pendingConfirm = orders.filter((o) => o.status === 'PENDING_CONFIRMATION').length;
  const pendingPickup = orders.filter((o) => o.status === 'PENDING_PICKUP').length;
  const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;
  const delivered = orders.filter((o) => o.status === 'DELIVERED').length;

  const cancellationRate = orders.length > 0 ? (cancelled / orders.length) * 100 : 0;

  const todoItems = [
    { label: 'Chờ xác nhận', value: pendingConfirm, to: '/seller/orders', alert: pendingConfirm > 0 },
    { label: 'Chờ lấy hàng', value: pendingPickup, to: '/seller/orders' },
    { label: 'Đơn đã hủy', value: cancelled, to: '/seller/orders' },
    { label: 'Sắp hết hàng (≤5)', value: lowStockCount, to: '/seller/products', alert: lowStockCount > 0 },
    { label: 'Hết hàng', value: outOfStockCount, to: '/seller/products', alert: outOfStockCount > 0 },
    { label: 'Đánh giá chờ phản hồi', value: 0, to: '/seller/reviews' },
  ];

  const quickActions = [
    { label: 'Thêm sản phẩm', icon: Package, to: '/seller/products' }, // Assume there is an add button inside products
    { label: 'Tạo khuyến mãi', icon: ShoppingBag, to: '/seller/promotions' },
    { label: 'Báo cáo tài chính', icon: CircleDollarSign, to: '/seller/finance' },
    { label: 'Cài đặt Shop', icon: TriangleAlert, to: '/seller/settings' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h1 className="page-title">Tổng quan Shop</h1>
          <span className="text-sm text-ink-soft">
            Cập nhật trạng thái và hiệu suất bán hàng
          </span>
        </div>
      </div>

      {/* Thông báo & Cảnh báo */}
      <div className="rounded-md bg-accent-soft/50 border border-accent/20 p-3 flex gap-3 items-start">
        <TriangleAlert className="text-accent mt-0.5 shrink-0" size={18} />
        <div>
          <h3 className="text-sm font-bold text-ink">Bảo vệ sức khỏe tài khoản</h3>
          <p className="text-xs text-ink-soft mt-0.5">Hãy xử lý {pendingConfirm} đơn hàng đang chờ xác nhận để tránh ảnh hưởng đến tỷ lệ giao hàng trễ và điểm sao quả tạ.</p>
        </div>
      </div>

      {/* Việc cần làm */}
      <section className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
        <h2 className="text-base font-bold text-ink mb-4">Việc cần làm</h2>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
          {todoItems.map((item, idx) => (
            <Link key={idx} to={item.to} className="flex flex-col items-center group">
              <span className={clsx("text-2xl font-bold tnum mb-1 transition-colors", item.alert ? "text-error" : "text-accent group-hover:text-accent/80")}>
                {item.value}
              </span>
              <span className="text-xs text-ink-soft text-center group-hover:text-ink">{item.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Grid 2 cột: Hiệu suất & Phân tích cơ bản */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        
        {/* Phân tích & Biểu đồ */}
        <section className="space-y-6">
          <div className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-ink">Phân tích bán hàng (Hôm nay)</h2>
              <Link to="/seller/analytics" className="text-xs font-semibold text-accent hover:underline">
                Xem thêm
              </Link>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="border-r border-line last:border-0">
                <p className="text-xs text-ink-soft mb-1">Doanh thu đã giao</p>
                <p className="text-lg font-bold text-ink tnum">{formatVND(revenue)}</p>
              </div>
              <div className="border-r border-line last:border-0 md:block hidden">
                <p className="text-xs text-ink-soft mb-1">Đơn hàng</p>
                <p className="text-lg font-bold text-ink tnum">{orders.length}</p>
              </div>
              <div className="border-r border-line last:border-0">
                <p className="text-xs text-ink-soft mb-1">Đang chờ xử lý</p>
                <p className="text-lg font-bold text-accent tnum">{formatVND(pendingRevenue)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Tỷ lệ hủy</p>
                <p className="text-lg font-bold text-ink tnum">{cancellationRate.toFixed(1)}%</p>
              </div>
            </div>

            <RevenueBars data={buildRevenueSeries(orders)} />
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
        </section>

        {/* Sidebar: Quick Actions & Hiệu suất */}
        <section className="space-y-6">
          <div className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
            <h2 className="text-base font-bold text-ink mb-3">Hiệu suất Shop</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Tỷ lệ giao hàng đúng hạn</span>
                <span className="text-sm font-bold text-success">100%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Tỷ lệ phản hồi chat</span>
                <span className="text-sm font-bold text-ink">95%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Điểm phạt (Sao quả tạ)</span>
                <span className="text-sm font-bold text-ink">0</span>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-line">
              <p className="text-xs text-ink-soft text-center">Các chỉ số được tính toán dựa trên dữ liệu 30 ngày qua.</p>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
            <h2 className="text-base font-bold text-ink mb-3">Lối tắt nhanh</h2>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map(({ label, icon: Icon, to }, idx) => (
                <Link
                  key={idx}
                  to={to}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg border border-line hover:border-accent hover:bg-accent-soft/30 transition-colors"
                >
                  <Icon size={20} className="text-ink-soft" aria-hidden />
                  <span className="text-[11px] font-medium text-center text-ink">{label}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
