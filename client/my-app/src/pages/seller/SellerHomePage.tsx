import { Link } from "react-router-dom";
import clsx from "clsx";
import {
  CircleDollarSign,
  Package,
  ShoppingBag,
  TriangleAlert,
  MapPin,
  Store,
  Calendar,
  TrendingUp,
  ArrowRight,
  Bell,
  Box,
  Truck,
  RotateCcw,
  Ban,
  MessageSquare
} from "lucide-react";
import {
  useManageProductControllerFindAll,
  useSellerOrderControllerFindAllManage,
  useChatControllerFindAll,
  useAnalyticsControllerOverview,
} from "../../api/hooks";
import { formatVND } from "../../lib/format";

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
  const analyticsQuery = useAnalyticsControllerOverview(
    { days: "7" },
    { query: { select: (res) => res.data } }
  );

  const products = productsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const chats = chatQuery.data ?? [];
  const analytics = analyticsQuery.data;

  const chatUnread = chats.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
  const outOfStockCount = products.filter((p) => p.isPublic && p.skus.every((s) => s.stock <= 0)).length;

  const pendingConfirm = orders.filter((o) => o.status === "PENDING_CONFIRMATION").length;
  const pendingPickup = orders.filter((o) => o.status === "PENDING_PICKUP").length;
  const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
  const returned = orders.filter((o) => o.status === "RETURNED").length;

  const todoItems = [
    { label: "Chờ xác nhận", value: pendingConfirm, to: "/seller/orders", alert: pendingConfirm > 0, icon: Box, color: "text-blue-500", bg: "bg-blue-50" },
    { label: "Chờ lấy hàng", value: pendingPickup, to: "/seller/orders", icon: Truck, color: "text-amber-500", bg: "bg-amber-50" },
    { label: "Đơn hủy", value: cancelled, to: "/seller/orders", icon: Ban, color: "text-red-500", bg: "bg-red-50" },
    { label: "Trả hàng/Hoàn tiền", value: returned, to: "/seller/orders", alert: returned > 0, icon: RotateCcw, color: "text-purple-500", bg: "bg-purple-50" },
    { label: "Hết hàng", value: outOfStockCount, to: "/seller/products", alert: outOfStockCount > 0, icon: Package, color: "text-gray-500", bg: "bg-gray-100" },
    { label: "Tin nhắn mới", value: chatUnread, to: "/seller/chat", alert: chatUnread > 0, icon: MessageSquare, color: "text-green-500", bg: "bg-green-50" },
  ];

  const quickActions = [
    { label: "Thêm sản phẩm", icon: Package, to: "/seller/products", color: "bg-blue-600" },
    { label: "Chương trình KM", icon: ShoppingBag, to: "/seller/promotions", color: "bg-rose-500" },
    { label: "Báo cáo tài chính", icon: CircleDollarSign, to: "/seller/finance", color: "bg-emerald-500" },
    { label: "Cài đặt Shop", icon: Store, to: "/seller/settings", color: "bg-slate-700" },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
            Tổng quan Kênh Người Bán
          </h1>
          <p className="text-sm text-ink-soft mt-1">
            Hiệu suất bán hàng và các công việc cần xử lý trong ngày.
          </p>
        </div>
        <Link to="/seller/analytics" className="btn btn--outline btn--sm bg-white">
          <TrendingUp size={16} className="mr-2" />
          <span className="btn-label">Phân tích chi tiết</span>
        </Link>
      </div>

      {/* ALERTS MODULE */}
      {(analytics?.alerts && analytics.alerts.length > 0) && (
        <div className="space-y-3">
          {analytics.alerts.map((alert, i) => (
            <div key={i} className={clsx(
              "rounded-xl border p-4 flex gap-4 items-start shadow-sm",
              alert.type === "LOW_STOCK" ? "bg-amber-50 border-amber-200" :
              alert.type.includes("HIGH") || alert.type.includes("LOW_FULFILLMENT") ? "bg-red-50 border-red-200" :
              "bg-blue-50 border-blue-200"
            )}>
              <div className={clsx(
                "p-2 rounded-full mt-0.5",
                alert.type === "LOW_STOCK" ? "bg-amber-100 text-amber-600" :
                alert.type.includes("HIGH") || alert.type.includes("LOW_FULFILLMENT") ? "bg-red-100 text-red-600" :
                "bg-blue-100 text-blue-600"
              )}>
                {alert.type === "LOW_STOCK" ? <Package size={18} /> :
                 alert.type === "NO_SALES" ? <TrendingUp size={18} /> :
                 <TriangleAlert size={18} />}
              </div>
              <div className="flex-1">
                <h3 className={clsx(
                  "text-sm font-bold",
                  alert.type === "LOW_STOCK" ? "text-amber-800" :
                  alert.type.includes("HIGH") || alert.type.includes("LOW_FULFILLMENT") ? "text-red-800" :
                  "text-blue-800"
                )}>
                  {alert.type === "LOW_STOCK" ? "Cảnh báo Tồn kho" :
                   alert.type === "NO_SALES" ? "Cảnh báo Sản phẩm" : "Cảnh báo Vận hành"}
                </h3>
                <p className={clsx(
                  "text-sm mt-1",
                  alert.type === "LOW_STOCK" ? "text-amber-700" :
                  alert.type.includes("HIGH") || alert.type.includes("LOW_FULFILLMENT") ? "text-red-700" :
                  "text-blue-700"
                )}>
                  {alert.message}
                </p>
              </div>
              {alert.type === "LOW_STOCK" && (
                <Link to="/seller/products" className="btn btn--outline btn--sm border-amber-300 text-amber-700 hover:bg-amber-100 shrink-0">
                  <span className="btn-label">Nhập thêm hàng</span>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* COLUMN 1: TO-DO (2/3 width on desktop) */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl shadow-sm border border-line p-6">
            <h2 className="text-lg font-bold text-ink mb-5 flex items-center gap-2">
              <Bell className="text-accent" size={20} />
              Việc cần làm
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {todoItems.map((item, idx) => (
                <Link
                  key={idx}
                  to={item.to}
                  className="group block rounded-xl border border-line hover:border-accent hover:shadow-md transition-all p-4 bg-white relative overflow-hidden"
                >
                  <div className={`absolute top-0 right-0 w-16 h-16 rounded-bl-full ${item.bg} opacity-50 -z-0 group-hover:scale-110 transition-transform`} />
                  <div className="flex items-start justify-between relative z-10 mb-3">
                    <div className={`p-2 rounded-lg ${item.bg} ${item.color}`}>
                      <item.icon size={20} />
                    </div>
                    {item.alert && (
                      <span className="flex h-3 w-3 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-error opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-error"></span>
                      </span>
                    )}
                  </div>
                  <div className="relative z-10">
                    <div className="text-3xl font-black text-ink group-hover:text-accent transition-colors">
                      {item.value}
                    </div>
                    <div className="text-sm font-medium text-ink-soft mt-1">
                      {item.label}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Quick Stats Summary */}
          <section className="bg-white rounded-2xl shadow-sm border border-line p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-ink flex items-center gap-2">
                <TrendingUp className="text-emerald-500" size={20} />
                Chỉ số quan trọng (7 ngày qua)
              </h2>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 divide-x divide-line">
              <div className="px-2">
                <div className="text-sm text-ink-soft mb-1">Doanh thu</div>
                <div className="text-xl font-bold text-emerald-600">{formatVND(analytics?.revenue.delivered ?? 0)}</div>
              </div>
              <div className="px-4">
                <div className="text-sm text-ink-soft mb-1">Đơn hàng</div>
                <div className="text-xl font-bold text-ink">{analytics?.orders.total ?? 0}</div>
              </div>
              <div className="px-4">
                <div className="text-sm text-ink-soft mb-1">Lượt truy cập</div>
                <div className="text-xl font-bold text-ink">{analytics?.views.total ?? 0}</div>
              </div>
              <div className="px-4">
                <div className="text-sm text-ink-soft mb-1">Tỷ lệ chuyển đổi</div>
                <div className="text-xl font-bold text-blue-600">{(analytics?.conversionRate ?? 0) * 100}%</div>
              </div>
            </div>
          </section>
        </div>

        {/* COLUMN 2: QUICK ACTIONS & TOP PRODUCTS */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl shadow-sm border border-line p-6">
            <h2 className="text-lg font-bold text-ink mb-5">Công cụ nhanh</h2>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map((action, i) => (
                <Link
                  key={i}
                  to={action.to}
                  className={`${action.color} text-white p-4 rounded-xl hover:brightness-110 transition-all flex flex-col items-center justify-center text-center gap-2 shadow-sm`}
                >
                  <action.icon size={24} />
                  <span className="text-sm font-semibold">{action.label}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-2xl shadow-sm border border-line p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-ink">Sản phẩm bán chạy</h2>
              <Link to="/seller/analytics" className="text-sm text-accent hover:underline">Xem thêm</Link>
            </div>
            <div className="space-y-4">
              {analytics?.topProducts && analytics.topProducts.length > 0 ? (
                analytics.topProducts.slice(0, 4).map((p, i) => (
                  <div key={i} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg transition-colors">
                    <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center shrink-0">
                      #{i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{p.name}</p>
                      <p className="text-xs text-ink-soft">{p.sales} đã bán</p>
                    </div>
                    <div className="text-sm font-bold text-ink">
                      {formatVND(p.revenue)}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-ink-soft text-sm">
                  Chưa có dữ liệu bán hàng trong thời gian này
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

