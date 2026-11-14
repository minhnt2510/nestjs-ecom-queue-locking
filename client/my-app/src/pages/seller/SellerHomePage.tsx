import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import {
  CircleDollarSign,
  Package,
  ShoppingBag,
  TriangleAlert,
  Store,
  TrendingUp,
  ArrowRight,
  Bell,
  Box,
  Truck,
  RotateCcw,
  Ban,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Eye,
  Percent,
  CheckCircle2,
  Zap,
  Sparkles,
  ChevronRight
} from "lucide-react";
import {
  useManageProductControllerFindAll,
  useSellerOrderControllerFindAllManage,
  useChatControllerFindAll,
  useAnalyticsControllerOverview,
} from "../../api/hooks";
import { conversionText, formatVND } from "../../lib/format";
import { SellerAiDigest } from "../../components/seller/SellerAiDigest";
import { SellerOnboardingChecklist } from "../../components/seller/SellerOnboardingChecklist";

export function SellerHomePage() {
  const [alertFilter, setAlertFilter] = useState<"all" | "op" | "stock">("all");
  const [alertsExpanded, setAlertsExpanded] = useState(false);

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
    { label: "Chờ xác nhận", value: pendingConfirm, to: "/seller/orders", alert: pendingConfirm > 0, icon: Box, color: "text-blue-600", bg: "bg-blue-50/80 border-blue-100" },
    { label: "Chờ lấy hàng", value: pendingPickup, to: "/seller/orders", icon: Truck, color: "text-amber-600", bg: "bg-amber-50/80 border-amber-100" },
    { label: "Đơn hủy", value: cancelled, to: "/seller/orders", icon: Ban, color: "text-rose-600", bg: "bg-rose-50/80 border-rose-100" },
    { label: "Trả hàng/Hoàn tiền", value: returned, to: "/seller/orders", alert: returned > 0, icon: RotateCcw, color: "text-purple-600", bg: "bg-purple-50/80 border-purple-100" },
    { label: "Hết hàng", value: outOfStockCount, to: "/seller/products", alert: outOfStockCount > 0, icon: Package, color: "text-slate-600", bg: "bg-slate-50 border-slate-200" },
    { label: "Tin nhắn mới", value: chatUnread, to: "/seller/chat", alert: chatUnread > 0, icon: MessageSquare, color: "text-emerald-600", bg: "bg-emerald-50/80 border-emerald-100" },
  ];

  const quickActions = [
    { label: "Thêm sản phẩm", icon: Package, to: "/seller/products", desc: "Đăng bán sản phẩm mới" },
    { label: "Chương trình KM", icon: ShoppingBag, to: "/seller/promotions", desc: "Tạo Voucher & Mã giảm giá" },
    { label: "Báo cáo tài chính", icon: CircleDollarSign, to: "/seller/finance", desc: "Theo dõi dòng tiền & đối soát" },
    { label: "Cài đặt Shop", icon: Store, to: "/seller/settings", desc: "Địa chỉ & cấu hình vận chuyển" },
  ];

  // Alert processing
  const rawAlerts = analytics?.alerts ?? [];
  const opAlerts = rawAlerts.filter(a => a.type.includes("HIGH") || a.type.includes("LOW_FULFILLMENT") || a.type === "NO_SALES");
  const stockAlerts = rawAlerts.filter(a => a.type === "LOW_STOCK");

  const filteredAlerts = alertFilter === "op" 
    ? opAlerts 
    : alertFilter === "stock" 
      ? stockAlerts 
      : rawAlerts;

  const viewsSeries = analytics?.views?.series ?? [];
  const maxViews = Math.max(...viewsSeries.map((s) => s.views), 1);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. DASHBOARD HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2.5">
            <span className="w-2 h-5 bg-accent rounded-full inline-block" />
            Tổng quan Kênh Người Bán
          </h1>
          <p className="text-xs text-ink-soft mt-1">
            Hiệu suất kinh doanh thực tế & các nhiệm vụ cần vận hành trong ngày.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link 
            to="/seller/analytics" 
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-accent bg-accent/5 hover:bg-accent/10 border border-accent/20 rounded-xl transition-all shadow-xs"
          >
            <TrendingUp size={15} />
            <span>Phân tích chi tiết</span>
            <ChevronRight size={14} />
          </Link>
        </div>
      </div>
      {/* Hướng dẫn khởi tạo cho người bán mới */}
      <SellerOnboardingChecklist />
      {/* Gợi ý hôm nay từ trợ lý AI */}
      <SellerAiDigest />
      {/* 2. TOP EXECUTIVE KPI CARDS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Revenue */}
        <div className="bg-white rounded-2xl border border-line p-5 shadow-xs hover:border-accent/30 transition-all">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft mb-2">
            <span>Doanh thu đã giao</span>
            <span className="p-2 rounded-xl bg-accent/10 text-accent">
              <CircleDollarSign size={18} />
            </span>
          </div>
          <div className="text-2xl font-black text-ink tracking-tight">
            {formatVND(analytics?.revenue.delivered ?? 0)}
          </div>
          <div className="mt-2 text-[11px] text-ink-soft flex items-center justify-between border-t border-line/60 pt-2">
            <span>Đang chờ giao:</span>
            <span className="font-bold text-accent">{formatVND(analytics?.revenue.pending ?? 0)}</span>
          </div>
        </div>

        {/* KPI 2: Total Orders */}
        <div className="bg-white rounded-2xl border border-line p-5 shadow-xs hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft mb-2">
            <span>Đơn hàng đã hoàn thành</span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <ShoppingBag size={18} />
            </span>
          </div>
          <div className="text-2xl font-black text-ink tracking-tight flex items-baseline gap-1.5">
            <span>{analytics?.orders.delivered ?? 0}</span>
            <span className="text-xs font-bold text-ink-soft">/ {analytics?.orders.total ?? 0} tổng đơn</span>
          </div>
          <div className="mt-2 text-[11px] text-ink-soft flex items-center justify-between border-t border-line/60 pt-2">
            <span>Đang chờ xử lý:</span>
            <span className="font-bold text-emerald-700">{analytics?.orders.pending ?? 0} đơn</span>
          </div>
        </div>

        {/* KPI 3: Views */}
        <div className="bg-white rounded-2xl border border-line p-5 shadow-xs hover:border-blue-300 transition-all">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft mb-2">
            <span>Lượt xem sản phẩm</span>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Eye size={18} />
            </span>
          </div>
          <div className="text-2xl font-black text-ink tracking-tight">
            {(analytics?.views.total ?? 0).toLocaleString("vi-VN")}
          </div>
          <div className="mt-2 text-[11px] text-ink-soft flex items-center justify-between border-t border-line/60 pt-2">
            <span>Kỳ thống kê:</span>
            <span className="font-bold text-blue-700">7 ngày gần nhất</span>
          </div>
        </div>

        {/* KPI 4: Conversion Rate */}
        <div className="bg-white rounded-2xl border border-line p-5 shadow-xs hover:border-purple-300 transition-all">
          <div className="flex items-center justify-between text-xs font-bold text-ink-soft mb-2">
            <span>Tỷ lệ chuyển đổi</span>
            <span className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <Percent size={18} />
            </span>
          </div>
          <div className="text-2xl font-black text-ink tracking-tight text-purple-700">
            {conversionText(analytics?.conversionRate)}
          </div>
          <div className="mt-2 text-[11px] text-ink-soft border-t border-line/60 pt-2">
            {conversionText(analytics?.conversionRate) === "—"
              ? "Chưa đủ lượt xem để tính"
              : "Đơn hợp lệ / lượt xem sản phẩm"}
          </div>
        </div>
      </div>

      {/* 4. MAIN CONTENT GRID (2/3 vs 1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT MAIN SECTION (2/3 Width) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Operational Hub: Việc cần làm */}
          <section className="bg-white rounded-2xl shadow-xs border border-line p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-accent/10 text-accent">
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">Danh sách Việc cần làm</h2>
                  <p className="text-xs text-ink-soft">Các đơn hàng & thông tin cần người bán tương tác xử lý ngay.</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-stone-100 rounded-lg text-ink-soft">
                Hôm nay
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {todoItems.map((item, idx) => (
                <Link
                  key={idx}
                  to={item.to}
                  className="group relative block rounded-xl border border-line hover:border-accent hover:shadow-md transition-all p-4 bg-white overflow-hidden"
                >
                  <div className="flex items-start justify-between relative z-10 mb-3">
                    <div className={clsx("p-2.5 rounded-xl border", item.bg, item.color)}>
                      <item.icon size={20} />
                    </div>
                    {item.alert && (
                      <span className="flex h-3 w-3 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600"></span>
                      </span>
                    )}
                  </div>
                  <div className="relative z-10">
                    <div className="text-3xl font-black text-ink group-hover:text-accent transition-colors">
                      {item.value}
                    </div>
                    <div className="text-xs font-semibold text-ink-soft mt-1 group-hover:text-ink transition-colors">
                      {item.label}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* 7-Day Performance Visual Chart Section */}
          <section className="bg-white rounded-2xl shadow-xs border border-line p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">Xu hướng Lượt xem (7 ngày qua)</h2>
                  <p className="text-xs text-ink-soft">Lưu lượng truy cập sản phẩm thực tế theo thời gian.</p>
                </div>
              </div>
              <Link to="/seller/analytics" className="text-xs font-bold text-accent hover:underline flex items-center gap-1">
                Xem báo cáo
                <ArrowRight size={14} />
              </Link>
            </div>

            {viewsSeries.length > 0 ? (
              <div className="pt-4">
                <div className="flex h-36 items-end gap-2 border-b border-line pb-2">
                  {viewsSeries.map((point, i) => {
                    const height = point.views > 0 ? Math.max((point.views / maxViews) * 100, 8) : 4;
                    const isToday = i === viewsSeries.length - 1;
                    const dateParts = point.date.split("-");
                    const shortDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : point.date;

                    return (
                      <div
                        key={point.date}
                        className="group relative flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                      >
                        {/* Hover Tooltip */}
                        <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-8 bg-ink text-white text-[10px] font-bold px-2 py-1 rounded shadow-md transition-opacity whitespace-nowrap z-20">
                          {shortDate}: {point.views} lượt xem
                        </div>
                        <div
                          className={clsx(
                            "w-full rounded-t-md transition-all duration-300",
                            point.views > 0
                              ? isToday
                                ? "bg-accent"
                                : "bg-accent/40 group-hover:bg-accent/80"
                              : "bg-slate-100"
                          )}
                          style={{ height: `${height}%` }}
                        />
                        <span className="text-[10px] font-medium text-ink-soft group-hover:text-ink transition-colors">
                          {shortDate}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[11px] text-ink-soft mt-3">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-accent/40 inline-block" /> Ngày trước
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-accent inline-block" /> Hôm nay
                    </span>
                  </div>
                  <span>Dữ liệu thời gian thực</span>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-ink-soft">
                Đang cập nhật biểu đồ phân tích 7 ngày qua...
              </div>
            )}
          </section>
        </div>

        {/* RIGHT SIDEBAR (1/3 Width) */}
        <div className="space-y-6">
          {/* Brand Aligned Quick Actions */}
          <section className="bg-white rounded-2xl shadow-xs border border-line p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Zap size={18} className="text-amber-500" />
                Công cụ nhanh
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {quickActions.map((action, i) => (
                <Link
                  key={i}
                  to={action.to}
                  className="group flex items-center gap-3.5 p-3.5 rounded-xl border border-line hover:border-accent/40 hover:bg-accent/5 transition-all shadow-2xs"
                >
                  <div className="p-2.5 rounded-xl bg-slate-100 group-hover:bg-accent group-hover:text-white text-ink transition-colors shrink-0">
                    <action.icon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-ink group-hover:text-accent transition-colors">
                      {action.label}
                    </div>
                    <div className="text-[11px] text-ink-soft truncate mt-0.5">
                      {action.desc}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-ink-soft group-hover:text-accent group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              ))}
            </div>
          </section>

          {/* Top Selling Products */}
          <section className="bg-white rounded-2xl shadow-xs border border-line p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Sparkles size={18} className="text-accent" />
                Sản phẩm bán chạy
              </h2>
              <Link to="/seller/analytics" className="text-xs font-bold text-accent hover:underline">
                Xem tất cả
              </Link>
            </div>

            <div className="space-y-3">
              {analytics?.topProducts && analytics.topProducts.length > 0 ? (
                analytics.topProducts.slice(0, 4).map((p, i) => {
                  const rankColors = [
                    "bg-amber-100 text-amber-800 border-amber-300",
                    "bg-slate-100 text-slate-700 border-slate-300",
                    "bg-orange-100 text-orange-800 border-orange-300",
                    "bg-gray-100 text-gray-700 border-gray-200"
                  ];
                  return (
                    <div key={i} className="flex items-center gap-3 p-2.5 hover:bg-stone-50/80 rounded-xl border border-transparent hover:border-line transition-all">
                      <div className={clsx("w-7 h-7 rounded-lg border font-black text-xs flex items-center justify-center shrink-0 shadow-2xs", rankColors[i] || rankColors[3])}>
                        #{i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-ink truncate hover:text-accent transition-colors">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-ink-soft mt-0.5">
                          Đã bán <span className="font-semibold text-ink">{p.sales}</span> sản phẩm
                        </p>
                      </div>
                      <div className="text-xs font-black text-ink text-right shrink-0">
                        {formatVND(p.revenue)}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-ink-soft text-xs">
                  Chưa có dữ liệu sản phẩm bán chạy trong thời gian này
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}


