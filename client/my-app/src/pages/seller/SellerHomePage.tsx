import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  Package,
  ShoppingBag,
  TriangleAlert,
  MessageCircle,
  Megaphone,
  MapPin,
  Store,
  Calendar,
  TrendingUp,
  Star,
} from 'lucide-react';
import {
  useManageProductControllerFindAll,
  useSellerOrderControllerFindAllManage,
  useChatControllerFindAll,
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
  return skus.some((sku) => sku.stock > 0 && sku.stock <= 5);
}

export function SellerHomePage() {
  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });
  const ordersQuery = useSellerOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });
  const chatQuery = useChatControllerFindAll({
    query: { select: (res) => res.data },
  });

  const products = productsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const chats = chatQuery.data ?? [];

  const chatUnread = chats.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);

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
  const returned = orders.filter((o) => o.status === 'RETURNED').length;
  const delivered = orders.filter((o) => o.status === 'DELIVERED').length;

  const cancellationRate = orders.length > 0 ? (cancelled / orders.length) * 100 : 0;
  
  // Mock Data for Advanced Analytics
  const shopVisits = 432; 
  const conversionRate = shopVisits > 0 ? (orders.length / shopVisits) * 100 : 0;
  const avgOrderValue = orders.length > 0 ? (revenue + pendingRevenue) / orders.length : 0;

  // Top products calculation
  const productSales = products.map(p => {
    // Tạm tính dựa trên số tồn giảm đi (nếu dữ liệu thật thì có thể dùng order snapshots)
    // Để mock, dùng (100 - max(stock)) làm lượt bán ảo hoặc từ bảng sku
    const totalSold = p.skus.reduce((a, s) => a + Math.max(0, 100 - s.stock), 0);
    return { ...p, totalSold };
  }).filter(p => p.totalSold > 0).sort((a, b) => b.totalSold - a.totalSold).slice(0, 5);

  const todoItems = [
    { label: 'Chờ xác nhận', value: pendingConfirm, to: '/seller/orders', alert: pendingConfirm > 0 },
    { label: 'Chờ lấy hàng', value: pendingPickup, to: '/seller/orders' },
    { label: 'Đơn trả hàng', value: returned, to: '/seller/orders', alert: returned > 0 },
    { label: 'Đơn đã hủy', value: cancelled, to: '/seller/orders' },
    { label: 'Sắp hết hàng', value: lowStockCount, to: '/seller/products', alert: lowStockCount > 0 },
    { label: 'Hết hàng', value: outOfStockCount, to: '/seller/products', alert: outOfStockCount > 0 },
    { label: 'Chờ phản hồi', value: 0, to: '/seller/reviews' }, // mock 0
    { label: 'Tin nhắn mới', value: chatUnread, to: '/chat', alert: chatUnread > 0 },
  ];

  const quickActions = [
    { label: 'Thêm sản phẩm', icon: Package, to: '/seller/products' }, 
    { label: 'Tạo khuyến mãi', icon: ShoppingBag, to: '/seller/promotions' },
    { label: 'Báo cáo tài chính', icon: CircleDollarSign, to: '/seller/finance' },
    { label: 'Cài đặt Shop', icon: Store, to: '/seller/settings' },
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
      {pendingConfirm > 0 && (
        <div className="rounded-md bg-accent-soft/50 border border-accent/20 p-3 flex gap-3 items-start">
          <TriangleAlert className="text-accent mt-0.5 shrink-0" size={18} />
          <div>
            <h3 className="text-sm font-bold text-ink">Bảo vệ sức khỏe tài khoản</h3>
            <p className="text-xs text-ink-soft mt-0.5">Hãy xử lý {pendingConfirm} đơn hàng đang chờ xác nhận để tránh ảnh hưởng đến tỷ lệ giao hàng trễ và điểm sao quả tạ.</p>
          </div>
        </div>
      )}

      {/* Việc cần làm */}
      <section className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
        <h2 className="text-base font-bold text-ink mb-4">Việc cần làm</h2>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-4">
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
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="border-r border-line last:border-0 pr-4">
                <p className="text-xs text-ink-soft mb-1">Lượt truy cập</p>
                <p className="text-lg font-bold text-ink tnum">{shopVisits}</p>
              </div>
              <div className="border-r border-line last:border-0 pr-4">
                <p className="text-xs text-ink-soft mb-1">Tỷ lệ chuyển đổi</p>
                <p className="text-lg font-bold text-ink tnum">{conversionRate.toFixed(1)}%</p>
              </div>
              <div className="border-r border-line last:border-0 pr-4">
                <p className="text-xs text-ink-soft mb-1">Đơn hàng</p>
                <p className="text-lg font-bold text-ink tnum">{orders.length}</p>
              </div>
              <div className="pr-4">
                <p className="text-xs text-ink-soft mb-1">Doanh số/Đơn</p>
                <p className="text-lg font-bold text-ink tnum">{formatVND(avgOrderValue)}</p>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-line grid grid-cols-2 gap-4 mb-6">
              <div>
                <p className="text-xs text-ink-soft mb-1">Doanh thu đã giao</p>
                <p className="text-xl font-bold text-ink tnum">{formatVND(revenue)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-soft mb-1">Doanh thu chờ xử lý</p>
                <p className="text-xl font-bold text-accent tnum">{formatVND(pendingRevenue)}</p>
              </div>
            </div>

            <RevenueBars data={buildRevenueSeries(orders)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sản phẩm bán chạy */}
            <div className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)] flex flex-col">
              <div className="border-b border-line px-4 py-3">
                <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
                  <TrendingUp size={16} className="text-accent" /> Sản phẩm bán chạy
                </h2>
              </div>
              <div className="p-4 flex-1">
                {productSales.length === 0 ? (
                   <p className="text-center text-xs text-ink-soft py-4">Chưa có dữ liệu bán hàng.</p>
                ) : (
                  <ul className="space-y-4">
                    {productSales.map((p, i) => (
                      <li key={p.id} className="flex items-center gap-3">
                        <span className="text-sm font-bold text-ink-soft w-4 tnum">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-ink truncate">{p.translations[0]?.name ?? p.sku}</p>
                          <p className="text-[10px] text-ink-soft mt-0.5">Đã bán {p.totalSold}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)] flex flex-col">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="text-sm font-bold text-ink">Đơn hàng gần đây</h2>
                <Link
                  to="/seller/orders"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent transition-opacity hover:opacity-80"
                >
                  Xem tất cả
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
                  {orders.slice(0, 4).map((order) => {
                    const total = order.snapshots.reduce(
                      (s, snap) => s + snap.price * snap.quantity,
                      0,
                    );
                    return (
                      <li key={order.id}>
                        <Link
                          to="/seller/orders"
                          className="flex items-center justify-between gap-2 px-4 py-2.5 transition-colors hover:bg-paper-emit"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="tnum text-xs font-semibold text-ink">
                              #{order.id}
                              <span className="ml-1.5 font-normal text-ink-soft truncate inline-block max-w-[80px] align-bottom">
                                {order.user?.name ?? 'Khách'}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={clsx(
                                'badge text-[9px] px-1.5 py-0.5',
                                orderStatusClass(order.status),
                              )}
                            >
                              {orderStatusLabel(order.status)}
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
        </section>

        {/* Sidebar: Quick Actions, Hiệu suất & Phụ trợ */}
        <section className="space-y-6">
          <div className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
            <h2 className="text-base font-bold text-ink mb-3">Hiệu suất Shop</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Tỷ lệ giao đúng hạn</span>
                <span className="text-sm font-bold text-success">100%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Tỷ lệ phản hồi chat</span>
                <span className="text-sm font-bold text-ink">95%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Tỷ lệ hủy đơn</span>
                <span className={clsx("text-sm font-bold", cancellationRate > 5 ? "text-error" : "text-ink")}>{cancellationRate.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-ink-soft">Điểm phạt</span>
                <span className="text-sm font-bold text-ink">0</span>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-line">
              <p className="text-[11px] text-ink-soft text-center leading-relaxed">
                Chỉ số được cập nhật dựa trên hoạt động 30 ngày qua của Shop. Giữ phong độ để tăng hiển thị nhé!
              </p>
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
                  <span className="text-[11px] font-medium text-center text-ink leading-tight">{label}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-[var(--shadow-card)] p-4 md:p-5">
            <h2 className="text-base font-bold text-ink mb-3">Công cụ nâng cao</h2>
            <ul className="space-y-1">
              <li>
                <Link to="/seller/promotions" className="flex items-center gap-3 p-2 rounded hover:bg-paper-emit transition-colors">
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-accent-soft text-accent">
                    <Megaphone size={16} />
                  </span>
                  <span className="text-sm font-medium text-ink">Trung tâm Marketing</span>
                </Link>
              </li>
              <li>
                <Link to="/seller/finance" className="flex items-center gap-3 p-2 rounded hover:bg-paper-emit transition-colors">
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-gold/10 text-gold">
                    <CircleDollarSign size={16} />
                  </span>
                  <span className="text-sm font-medium text-ink">Tài khoản Ngân hàng</span>
                </Link>
              </li>
              <li>
                <Link to="/seller/settings" className="flex items-center gap-3 p-2 rounded hover:bg-paper-emit transition-colors">
                  <span className="grid place-items-center w-8 h-8 rounded-full bg-ink/5 text-ink-soft">
                    <MapPin size={16} />
                  </span>
                  <span className="text-sm font-medium text-ink">Địa chỉ kho lấy hàng</span>
                </Link>
              </li>
              <li>
                <button className="w-full flex items-center justify-between p-2 rounded hover:bg-paper-emit transition-colors text-left group">
                  <div className="flex items-center gap-3">
                    <span className="grid place-items-center w-8 h-8 rounded-full bg-ink/5 text-ink-soft">
                      <Calendar size={16} />
                    </span>
                    <span className="text-sm font-medium text-ink">Chế độ Tạm nghỉ</span>
                  </div>
                  <span className="text-[10px] bg-line text-ink-soft px-1.5 py-0.5 rounded font-bold">TẮT</span>
                </button>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
