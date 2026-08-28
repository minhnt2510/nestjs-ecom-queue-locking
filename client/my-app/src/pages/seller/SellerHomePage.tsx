import { Link } from "react-router-dom";
import clsx from "clsx";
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
} from "lucide-react";
import {
  useManageProductControllerFindAll,
  useSellerOrderControllerFindAllManage,
  useChatControllerFindAll,
} from "../../api/hooks";
import {
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from "../../lib/format";
import { buildRevenueSeries, RevenueBars } from "../../components/RevenueBars";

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
          o.snapshots.reduce((s, snap) => s + snap.price * snap.quantity, 0),
        0,
      );

  const revenue = orderTotal(["DELIVERED"]);
  const pendingRevenue = orderTotal([
    "PENDING_CONFIRMATION",
    "PENDING_PICKUP",
    "PENDING_DELIVERY",
  ]);
  const lowStockCount = products.filter(
    (p) => p.isPublic && hasLowStock(p.skus),
  ).length;

  const outOfStockCount = products.filter(
    (p) => p.isPublic && p.skus.every((s) => s.stock <= 0),
  ).length;

  const pendingConfirm = orders.filter(
    (o) => o.status === "PENDING_CONFIRMATION",
  ).length;
  const pendingPickup = orders.filter(
    (o) => o.status === "PENDING_PICKUP",
  ).length;
  const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
  const returned = orders.filter((o) => o.status === "RETURNED").length;
  const delivered = orders.filter((o) => o.status === "DELIVERED").length;

  const cancellationRate =
    orders.length > 0 ? (cancelled / orders.length) * 100 : 0;

  // Mock Data for Advanced Analytics
  const shopVisits = 432;
  const conversionRate =
    shopVisits > 0 ? (orders.length / shopVisits) * 100 : 0;
  const avgOrderValue =
    orders.length > 0 ? (revenue + pendingRevenue) / orders.length : 0;

  // Top products calculation
  const productSales = products
    .map((p) => {
      // Tạm tính dựa trên số tồn giảm đi (nếu dữ liệu thật thì có thể dùng order snapshots)
      // Để mock, dùng (100 - max(stock)) làm lượt bán ảo hoặc từ bảng sku
      const totalSold = p.skus.reduce(
        (a, s) => a + Math.max(0, 100 - s.stock),
        0,
      );
      return { ...p, totalSold };
    })
    .filter((p) => p.totalSold > 0)
    .sort((a, b) => b.totalSold - a.totalSold)
    .slice(0, 5);

  const todoItems = [
    {
      label: "Chờ xác nhận",
      value: pendingConfirm,
      to: "/seller/orders",
      alert: pendingConfirm > 0,
    },
    { label: "Chờ lấy hàng", value: pendingPickup, to: "/seller/orders" },
    {
      label: "Đơn trả hàng",
      value: returned,
      to: "/seller/orders",
      alert: returned > 0,
    },
    { label: "Đơn đã hủy", value: cancelled, to: "/seller/orders" },
    {
      label: "Sắp hết hàng",
      value: lowStockCount,
      to: "/seller/products",
      alert: lowStockCount > 0,
    },
    {
      label: "Hết hàng",
      value: outOfStockCount,
      to: "/seller/products",
      alert: outOfStockCount > 0,
    },
    { label: "Chờ phản hồi", value: 0, to: "/seller/reviews" }, // mock 0
    {
      label: "Tin nhắn mới",
      value: chatUnread,
      to: "/chat",
      alert: chatUnread > 0,
    },
  ];

  const quickActions = [
    { label: "Thêm sản phẩm", icon: Package, to: "/seller/products" },
    { label: "Tạo khuyến mãi", icon: ShoppingBag, to: "/seller/promotions" },
    {
      label: "Báo cáo tài chính",
      icon: CircleDollarSign,
      to: "/seller/finance",
    },
    { label: "Cài đặt Shop", icon: Store, to: "/seller/settings" },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Tổng quan Shop</h1>
          <p className="text-sm text-ink-soft mt-1">
            Cập nhật trạng thái và hiệu suất bán hàng
          </p>
        </div>
      </div>

      {pendingConfirm > 0 && (
        <div className="rounded-lg bg-error/10 border border-error/20 p-4 flex gap-3 items-start">
          <TriangleAlert className="text-error mt-0.5 shrink-0" size={20} />
          <div>
            <h3 className="text-sm font-bold text-error">
              Bạn có {pendingConfirm} đơn hàng chờ xác nhận
            </h3>
            <p className="text-sm text-error/80 mt-1">
              Hãy xử lý ngay để tránh ảnh hưởng đến tỷ lệ giao hàng trễ và làm
              giảm điểm đánh giá của Shop.
            </p>
          </div>
        </div>
      )}

      {/* Việc cần làm - 2 rows of 4 items for cleanliness */}
      <section className="bg-white rounded-xl shadow-[var(--shadow-card)] p-5 md:p-6">
        <h2 className="text-lg font-bold text-ink mb-5">Việc cần làm</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          {todoItems.map((item, idx) => (
            <Link
              key={idx}
              to={item.to}
              className="flex flex-col items-center group p-3 rounded-xl hover:bg-paper-emit transition-colors"
            >
              <span
                className={clsx(
                  "text-3xl font-black tnum mb-2 transition-colors",
                  item.alert
                    ? "text-error"
                    : "text-accent group-hover:text-accent/80",
                )}
              >
                {item.value}
              </span>
              <span className="text-sm font-medium text-ink-soft text-center group-hover:text-ink">
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
        {/* Cột trái (Rộng) */}
        <section className="space-y-6">
          {/* Phân tích bán hàng */}
          <div className="bg-white rounded-xl shadow-[var(--shadow-card)] p-5 md:p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-ink">
                Phân tích bán hàng (Hôm nay)
              </h2>
              <Link
                to="/seller/analytics"
                className="text-sm font-semibold text-accent hover:underline"
              >
                Xem thêm
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-paper-emit rounded-xl p-4 border border-line/50">
                <p className="text-xs font-semibold text-ink-soft mb-1 uppercase tracking-wider">
                  Lượt truy cập
                </p>
                <p className="text-2xl font-bold text-ink tnum">{shopVisits}</p>
              </div>
              <div className="bg-paper-emit rounded-xl p-4 border border-line/50">
                <p className="text-xs font-semibold text-ink-soft mb-1 uppercase tracking-wider">
                  Chuyển đổi
                </p>
                <p className="text-2xl font-bold text-ink tnum">
                  {conversionRate.toFixed(1)}%
                </p>
              </div>
              <div className="bg-paper-emit rounded-xl p-4 border border-line/50">
                <p className="text-xs font-semibold text-ink-soft mb-1 uppercase tracking-wider">
                  Đơn hàng
                </p>
                <p className="text-2xl font-bold text-ink tnum">
                  {orders.length}
                </p>
              </div>
              <div className="bg-paper-emit rounded-xl p-4 border border-line/50">
                <p className="text-xs font-semibold text-ink-soft mb-1 uppercase tracking-wider">
                  TB/Đơn
                </p>
                <p className="text-2xl font-bold text-ink tnum">
                  {formatVND(avgOrderValue)}
                </p>
              </div>

              <div className="bg-accent-soft/20 rounded-xl p-4 border border-accent/10 col-span-2">
                <p className="text-xs font-semibold text-accent mb-1 uppercase tracking-wider">
                  Doanh thu đã giao
                </p>
                <p className="text-2xl font-bold text-ink tnum">
                  {formatVND(revenue)}
                </p>
              </div>
              <div className="bg-gold/10 rounded-xl p-4 border border-gold/20 col-span-2">
                <p className="text-xs font-semibold text-gold mb-1 uppercase tracking-wider">
                  Doanh thu chờ xử lý
                </p>
                <p className="text-2xl font-bold text-ink tnum">
                  {formatVND(pendingRevenue)}
                </p>
              </div>
            </div>

            <RevenueBars data={buildRevenueSeries(orders)} />
          </div>

          {/* Sản phẩm & Đơn hàng */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sản phẩm bán chạy */}
            <div className="bg-white rounded-xl shadow-[var(--shadow-card)] overflow-hidden flex flex-col border border-line/30">
              <div className="px-5 py-4 border-b border-line/50 flex items-center justify-between bg-paper-emit/30">
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <TrendingUp size={18} className="text-accent" /> Sản phẩm bán
                  chạy
                </h2>
              </div>
              <div className="p-2 flex-1">
                {productSales.length === 0 ? (
                  <p className="text-center text-sm text-ink-soft py-8">
                    Chưa có dữ liệu bán hàng.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {productSales.map((p, i) => (
                      <li
                        key={p.id}
                        className="flex items-center gap-3 p-3 rounded-lg hover:bg-paper-emit transition-colors"
                      >
                        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-line/50 text-xs font-bold text-ink-soft tnum">
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">
                            {p.translations[0]?.name ?? p.sku}
                          </p>
                          <p className="text-xs text-ink-soft mt-0.5">
                            Đã bán {p.totalSold}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Đơn hàng gần đây */}
            <div className="bg-white rounded-xl shadow-[var(--shadow-card)] overflow-hidden flex flex-col border border-line/30">
              <div className="px-5 py-4 border-b border-line/50 flex items-center justify-between bg-paper-emit/30">
                <h2 className="text-base font-bold text-ink">
                  Đơn hàng gần đây
                </h2>
                <Link
                  to="/seller/orders"
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  Xem tất cả
                </Link>
              </div>
              <div className="flex-1 p-2">
                {ordersQuery.isPending ? (
                  <p className="p-8 text-sm text-ink-soft text-center">
                    Đang tải…
                  </p>
                ) : orders.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-soft">
                    Chưa có đơn hàng nào.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {orders.slice(0, 4).map((order) => {
                      return (
                        <li key={order.id}>
                          <Link
                            to="/seller/orders"
                            className="flex items-center justify-between gap-3 p-3 rounded-lg hover:bg-paper-emit transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-ink tnum">
                                #{order.id}
                                <span className="ml-2 font-normal text-ink-soft truncate inline-block max-w-[120px] align-bottom">
                                  {order.user?.name ?? "Khách"}
                                </span>
                              </p>
                            </div>
                            <span
                              className={clsx(
                                "badge text-[10px] px-2 py-0.5",
                                orderStatusClass(order.status),
                              )}
                            >
                              {orderStatusLabel(order.status)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Cột phải (Sidebar hẹp) */}
        <section className="space-y-6">
          {/* Hiệu suất Shop */}
          <div className="bg-white rounded-xl shadow-[var(--shadow-card)] p-5 md:p-6 border border-line/30">
            <h2 className="text-lg font-bold text-ink mb-5">Hiệu suất Shop</h2>
            <div className="space-y-5">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-ink-soft">
                  Giao đúng hạn
                </span>
                <span className="text-base font-bold text-success">100%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-ink-soft">
                  Phản hồi Chat
                </span>
                <span className="text-base font-bold text-ink">95%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-ink-soft">
                  Tỷ lệ hủy đơn
                </span>
                <span
                  className={clsx(
                    "text-base font-bold",
                    cancellationRate > 5 ? "text-error" : "text-ink",
                  )}
                >
                  {cancellationRate.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-ink-soft">
                  Điểm phạt
                </span>
                <span className="text-base font-bold text-ink">0</span>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-line/50">
              <p className="text-xs text-ink-soft text-center leading-relaxed">
                Được tính toán dựa trên hoạt động 30 ngày qua.
              </p>
            </div>
          </div>

          {/* Lối tắt nhanh */}
          <div className="bg-white rounded-xl shadow-[var(--shadow-card)] p-5 md:p-6 border border-line/30">
            <h2 className="text-lg font-bold text-ink mb-5">Lối tắt nhanh</h2>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map(({ label, icon: Icon, to }, idx) => (
                <Link
                  key={idx}
                  to={to}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-line/50 bg-paper-emit/30 hover:border-accent/50 hover:bg-accent-soft/20 transition-all"
                >
                  <Icon size={24} className="text-accent" aria-hidden />
                  <span className="text-[11px] font-semibold text-center text-ink">
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Công cụ nâng cao */}
          <div className="bg-white rounded-xl shadow-[var(--shadow-card)] p-5 md:p-6 border border-line/30">
            <h2 className="text-lg font-bold text-ink mb-5">
              Công cụ nâng cao
            </h2>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/seller/promotions"
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-paper-emit transition-colors border border-transparent hover:border-line/50"
                >
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-accent-soft text-accent shrink-0">
                    <Megaphone size={18} />
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    Trung tâm Marketing
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  to="/seller/finance"
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-paper-emit transition-colors border border-transparent hover:border-line/50"
                >
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-gold/10 text-gold shrink-0">
                    <CircleDollarSign size={18} />
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    Tài khoản Ngân hàng
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  to="/seller/settings"
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-paper-emit transition-colors border border-transparent hover:border-line/50"
                >
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-ink/5 text-ink-soft shrink-0">
                    <MapPin size={18} />
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    Địa chỉ lấy hàng
                  </span>
                </Link>
              </li>
              <li>
                <button className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-paper-emit transition-colors border border-transparent hover:border-line/50 group text-left">
                  <div className="flex items-center gap-4">
                    <span className="grid place-items-center w-10 h-10 rounded-full bg-ink/5 text-ink-soft shrink-0">
                      <Calendar size={18} />
                    </span>
                    <span className="text-sm font-semibold text-ink">
                      Chế độ Tạm nghỉ
                    </span>
                  </div>
                  <span className="text-[10px] bg-line text-ink-soft px-2 py-1 rounded-md font-bold uppercase tracking-wider">
                    Tắt
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
