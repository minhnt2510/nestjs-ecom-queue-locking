import { useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleDollarSign,
  Eye,
  Percent,
  Package,
  ShoppingBag,
  Star,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useAnalyticsControllerOverview } from "../../api/hooks";
import { formatVND } from "../../lib/format";

const TIME_RANGES = [
  { label: "7 ngày", value: 7 },
  { label: "14 ngày", value: 14 },
  { label: "30 ngày", value: 30 },
  { label: "90 ngày", value: 90 },
];

export function SellerAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [alertFilter, setAlertFilter] = useState<"all" | "op" | "stock">("all");
  const [alertsExpanded, setAlertsExpanded] = useState(false);

  const { data, isPending, isError } = useAnalyticsControllerOverview(
    { days: String(days) },
    { query: { select: (res) => res.data } },
  );

  const views = data?.views;
  const orders = data?.orders;
  const revenue = data?.revenue;
  const rating = data?.rating;
  const topProducts = data?.topProducts ?? [];
  const alerts = data?.alerts ?? [];

  const completedOrders =
    (orders?.delivered ?? 0) +
    (orders?.cancelled ?? 0) +
    (orders?.returned ?? 0);
  const fulfillmentRate =
    completedOrders > 0
      ? Math.round(((orders?.delivered ?? 0) / completedOrders) * 100)
      : 100;
  const cancelRate =
    completedOrders > 0
      ? Math.round(((orders?.cancelled ?? 0) / completedOrders) * 100)
      : 0;

  const viewsSeries = views?.series ?? [];
  const maxViews = Math.max(...viewsSeries.map((s) => s.views), 1);

  // Alert processing
  const opAlerts = alerts.filter(
    (a) =>
      a.type.includes("HIGH") ||
      a.type.includes("LOW_FULFILLMENT") ||
      a.type === "NO_SALES",
  );
  const stockAlerts = alerts.filter((a) => a.type === "LOW_STOCK");

  const filteredAlerts =
    alertFilter === "op"
      ? opAlerts
      : alertFilter === "stock"
        ? stockAlerts
        : alerts;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* Header & Filter */}
      <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-ink">
            <span className="inline-block h-6 w-2.5 rounded-full bg-accent" />
            Phân tích hiệu suất kinh doanh
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            Theo dõi lưu lượng truy cập, tỷ lệ chuyển đổi, doanh thu và chất
            lượng phục vụ
          </p>
        </div>

        {/* Time range selector */}
        <div className="inline-flex rounded-xl border border-line bg-white p-1 shadow-xs">
          {TIME_RANGES.map((range) => (
            <button
              key={range.value}
              type="button"
              onClick={() => setDays(range.value)}
              className={clsx(
                "rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                days === range.value
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:text-ink",
              )}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm font-medium text-ink-soft shadow-xs">
          Đang tải dữ liệu phân tích…
        </div>
      ) : isError || !data ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-12 text-center text-sm font-semibold text-rose-700 shadow-xs">
          Không thể tải dữ liệu phân tích. Vui lòng thử lại sau.
        </div>
      ) : (
        <>
          {/* Smart Collapsible Alert Hub */}
          {alerts.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/50 shadow-xs transition-all">
              {/* Alert Summary Header */}
              <div className="flex flex-col gap-3 bg-amber-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-amber-500/15 p-2 text-amber-700">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-amber-950">
                        Cảnh báo kinh doanh & vận hành
                      </h2>
                      <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-black text-amber-900">
                        {alerts.length} phát hiện
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-amber-800">
                      Ghi nhận trong {days} ngày qua:{" "}
                      {opAlerts.length > 0
                        ? `${opAlerts.length} chỉ số cần lưu ý`
                        : ""}{" "}
                      {opAlerts.length > 0 && stockAlerts.length > 0
                        ? "và"
                        : ""}{" "}
                      {stockAlerts.length > 0
                        ? `${stockAlerts.length} sản phẩm sắp hết hàng`
                        : ""}
                      .
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {/* Alert Filter Tabs */}
                  <div className="inline-flex rounded-lg bg-amber-100/70 p-0.5 text-xs font-semibold text-amber-900">
                    <button
                      onClick={() => setAlertFilter("all")}
                      className={clsx(
                        "rounded-md px-2.5 py-1 transition-colors",
                        alertFilter === "all"
                          ? "bg-white text-amber-950 shadow-xs"
                          : "hover:text-amber-950",
                      )}
                    >
                      Tất cả ({alerts.length})
                    </button>
                    {opAlerts.length > 0 && (
                      <button
                        onClick={() => setAlertFilter("op")}
                        className={clsx(
                          "rounded-md px-2.5 py-1 transition-colors",
                          alertFilter === "op"
                            ? "bg-white text-amber-950 shadow-xs"
                            : "hover:text-amber-950",
                        )}
                      >
                        Vận hành ({opAlerts.length})
                      </button>
                    )}
                    {stockAlerts.length > 0 && (
                      <button
                        onClick={() => setAlertFilter("stock")}
                        className={clsx(
                          "rounded-md px-2.5 py-1 transition-colors",
                          alertFilter === "stock"
                            ? "bg-white text-amber-950 shadow-xs"
                            : "hover:text-amber-950",
                        )}
                      >
                        Tồn kho ({stockAlerts.length})
                      </button>
                    )}
                  </div>

                  {/* Toggle Expand/Collapse */}
                  <button
                    onClick={() => setAlertsExpanded(!alertsExpanded)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300/60 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 shadow-xs transition-colors hover:bg-amber-100/50"
                  >
                    <span>{alertsExpanded ? "Thu gọn" : "Xem chi tiết"}</span>
                    {alertsExpanded ? (
                      <ChevronUp size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Alert List */}
              {alertsExpanded && (
                <div className="max-h-72 space-y-2.5 overflow-y-auto border-t border-amber-200/60 bg-white/60 p-4">
                  {filteredAlerts.map((alert, idx) => {
                    const isOp =
                      alert.type.includes("HIGH") ||
                      alert.type.includes("LOW_FULFILLMENT") ||
                      alert.type === "NO_SALES";
                    return (
                      <div
                        key={idx}
                        className={clsx(
                          "flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors",
                          isOp
                            ? "border-red-200/80 bg-red-50/60 text-red-950"
                            : "border-amber-200/80 bg-amber-50/60 text-amber-950",
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={clsx(
                              "shrink-0 rounded-lg p-1.5",
                              isOp
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700",
                            )}
                          >
                            {alert.type === "LOW_STOCK" ? (
                              <Package size={14} />
                            ) : (
                              <AlertTriangle size={14} />
                            )}
                          </span>
                          <span className="font-medium">{alert.message}</span>
                        </div>
                        {alert.type === "LOW_STOCK" && (
                          <Link
                            to="/seller/products"
                            className="shrink-0 rounded-lg border border-amber-300/70 bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-200"
                          >
                            Nhập thêm hàng
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800 shadow-xs">
              <CheckCircle2
                className="size-4 shrink-0 text-emerald-600"
                aria-hidden
              />
              <span>
                Chỉ số kinh doanh ổn định, không có cảnh báo bất thường trong{" "}
                {days} ngày qua.
              </span>
            </div>
          )}

          {/* Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {/* 1. Doanh thu */}
            <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-accent/30">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-ink-soft">
                <span className="truncate">Doanh thu đã giao</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                  <CircleDollarSign size={16} aria-hidden />
                </span>
              </div>
              <p
                className="tnum mt-3 truncate text-lg font-black tracking-tight text-ink xl:text-xl"
                title={formatVND(revenue?.delivered ?? 0)}
              >
                {formatVND(revenue?.delivered ?? 0)}
              </p>
              <p className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-ink-soft">
                <span className="shrink-0">Đang chờ:</span>
                <span
                  className="truncate font-bold text-accent"
                  title={formatVND(revenue?.pending ?? 0)}
                >
                  {formatVND(revenue?.pending ?? 0)}
                </span>
              </p>
            </div>

            {/* 2. Lượt xem */}
            <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-blue-300">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-ink-soft">
                <span className="truncate">Lượt xem sản phẩm</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <Eye size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 truncate text-lg font-black tracking-tight text-ink xl:text-xl">
                {(views?.total ?? 0).toLocaleString("vi-VN")}
              </p>
              <p className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-ink-soft">
                <span className="shrink-0">14 ngày gần nhất:</span>
                <span className="truncate font-bold text-blue-700">
                  {viewsSeries
                    .reduce((s, d) => s + d.views, 0)
                    .toLocaleString("vi-VN")}{" "}
                  lượt
                </span>
              </p>
            </div>

            {/* 3. Đơn hàng */}
            <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-emerald-300">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-ink-soft">
                <span className="truncate">Đơn đã giao / Tổng</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShoppingBag size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 flex items-baseline gap-1 truncate text-lg font-black tracking-tight text-ink xl:text-xl">
                {orders?.delivered ?? 0}{" "}
                <span className="text-xs font-bold text-ink-soft">
                  / {orders?.total ?? 0} đơn
                </span>
              </p>
              <p className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-ink-soft">
                <span className="shrink-0">Đang chờ xử lý:</span>
                <span className="truncate font-bold text-emerald-700">
                  {orders?.pending ?? 0} đơn
                </span>
              </p>
            </div>

            {/* 4. Tỷ lệ chuyển đổi */}
            <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-purple-300">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-ink-soft">
                <span className="truncate">Tỷ lệ chuyển đổi</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-purple-50 text-purple-600">
                  <Percent size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 truncate text-lg font-black tracking-tight text-purple-700 xl:text-xl">
                {((data.conversionRate ?? 0) * 100).toFixed(1)}%
              </p>
              <p className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-ink-soft">
                <span className="shrink-0">Hiệu suất đơn:</span>
                <span className="truncate font-bold text-purple-700">Tốt</span>
              </p>
            </div>

            {/* 5. Đánh giá */}
            <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-xs transition-all hover:border-amber-300">
              <div className="flex items-center justify-between gap-1 text-xs font-bold text-ink-soft">
                <span className="truncate">Đánh giá trung bình</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <Star size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 flex items-baseline gap-1 truncate text-lg font-black tracking-tight text-ink xl:text-xl">
                {(rating?.average ?? 0).toFixed(1)}{" "}
                <span className="text-xs font-bold text-ink-soft">/ 5.0</span>
              </p>
              <p className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-[11px] text-ink-soft">
                <span className="shrink-0">Lượt đánh giá:</span>
                <span className="truncate font-bold text-amber-700">
                  {rating?.count ?? 0} lượt
                </span>
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Biểu đồ lượt xem 14 ngày */}
            <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-accent" aria-hidden />
                  <h2 className="text-sm font-bold text-ink">
                    Lượt xem 14 ngày gần đây
                  </h2>
                </div>
                <span className="text-xs text-ink-soft">
                  Tổng:{" "}
                  <span className="font-bold text-accent">
                    {viewsSeries.reduce((s, d) => s + d.views, 0)}
                  </span>{" "}
                  lượt
                </span>
              </div>

              <div
                className="mt-6 flex h-36 items-end gap-1.5"
                role="img"
                aria-label="Biểu đồ lượt xem 14 ngày gần đây"
              >
                {viewsSeries.map((point, i) => {
                  const height =
                    point.views > 0
                      ? Math.max((point.views / maxViews) * 100, 6)
                      : 2;
                  const isToday = i === viewsSeries.length - 1;
                  const dateParts = point.date.split("-");
                  const shortDate =
                    dateParts.length === 3
                      ? `${dateParts[2]}/${dateParts[1]}`
                      : point.date;

                  return (
                    <div
                      key={point.date}
                      className="group relative flex flex-1 flex-col items-center gap-1"
                      title={`${shortDate}: ${point.views} lượt xem`}
                    >
                      <span
                        className={clsx(
                          "w-full rounded-xs transition-all",
                          point.views > 0
                            ? isToday
                              ? "bg-gold"
                              : "bg-accent/75 group-hover:bg-accent"
                            : "bg-line",
                        )}
                        style={{ height: `${height}%` }}
                      />
                      <span
                        className={clsx(
                          "text-[9px] tabular-nums",
                          i % 2 === 0 ? "text-ink-soft" : "text-transparent",
                        )}
                      >
                        {shortDate}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-ink-soft">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-xs bg-accent/75" /> Các ngày
                    trước
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-2 rounded-xs bg-gold" /> Hôm nay
                  </span>
                </div>
                <span>Tự động cập nhật theo lượt xem thực tế</span>
              </div>
            </div>

            {/* Sức khỏe vận hành & đơn hàng */}
            <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">
                  Cơ cấu & Sức khỏe đơn hàng
                </h2>
                <span className="text-xs text-ink-soft">
                  Tổng {orders?.total ?? 0} đơn
                </span>
              </div>

              {/* Progress bars */}
              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-emerald-700">
                      Đã giao thành công ({orders?.delivered ?? 0})
                    </span>
                    <span className="tnum font-bold text-emerald-700">
                      {fulfillmentRate}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${fulfillmentRate}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-blue-700">
                      Đang xử lý / Chờ giao ({orders?.pending ?? 0})
                    </span>
                    <span className="tnum font-bold text-blue-700">
                      {orders?.total
                        ? Math.round(
                            ((orders.pending ?? 0) / orders.total) * 100,
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-blue-100">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{
                        width: `${orders?.total ? ((orders.pending ?? 0) / orders.total) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-red-700">
                      Đã hủy đơn ({orders?.cancelled ?? 0})
                    </span>
                    <span className="tnum font-bold text-red-700">
                      {cancelRate}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-red-100">
                    <div
                      className="h-full rounded-full bg-red-500 transition-all"
                      style={{ width: `${cancelRate}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-amber-700">
                      Trả hàng / Hoàn tiền ({orders?.returned ?? 0})
                    </span>
                    <span className="tnum font-bold text-amber-700">
                      {completedOrders > 0
                        ? Math.round(
                            ((orders?.returned ?? 0) / completedOrders) * 100,
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-amber-100">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{
                        width: `${completedOrders > 0 ? ((orders?.returned ?? 0) / completedOrders) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-md border border-line bg-paper-emit p-3 text-xs leading-relaxed text-ink-soft">
                <p>
                  Mục tiêu lý tưởng: Tỷ lệ giao thành công{" "}
                  <span className="font-semibold text-emerald-700">≥ 80%</span>,
                  tỷ lệ hủy đơn{" "}
                  <span className="font-semibold text-red-700">≤ 10%</span>.
                </p>
              </div>
            </div>
          </div>

          {/* Top 5 Sản phẩm bán chạy */}
          <div className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Top 5 Sản phẩm bán chạy
                </h2>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Xếp hạng theo số lượng bán ra trong {days} ngày gần nhất
                </p>
              </div>
              <Link
                to="/seller/products"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
              >
                Quản lý sản phẩm <ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>

            {topProducts.length === 0 ? (
              <p className="p-8 text-center text-sm text-ink-soft">
                Chưa có dữ liệu bán hàng trong khoảng thời gian này.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-paper-emit text-ink-soft">
                    <tr>
                      <th className="px-4 py-3 font-semibold">#</th>
                      <th className="px-4 py-3 font-semibold">Tên sản phẩm</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Lượt xem
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Đã bán
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Doanh thu
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Tỷ lệ mua/xem
                      </th>
                      <th className="px-4 py-3 text-center font-semibold">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {topProducts.map((p, idx) => {
                      const conv =
                        p.views > 0
                          ? ((p.sales / p.views) * 100).toFixed(1)
                          : "—";
                      return (
                        <tr
                          key={p.productId}
                          className="hover:bg-paper-emit/60"
                        >
                          <td className="px-4 py-3.5 font-bold text-ink-soft">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-ink">
                            <span className="font-semibold">{p.name}</span>
                            <span className="ml-1.5 text-[11px] text-ink-soft">
                              #{p.productId}
                            </span>
                          </td>
                          <td className="tnum px-4 py-3.5 text-right font-medium text-ink-soft">
                            {p.views.toLocaleString("vi-VN")}
                          </td>
                          <td className="tnum px-4 py-3.5 text-right font-bold text-accent">
                            {p.sales.toLocaleString("vi-VN")}
                          </td>
                          <td className="tnum px-4 py-3.5 text-right font-bold text-ink">
                            {formatVND(p.revenue)}
                          </td>
                          <td className="tnum px-4 py-3.5 text-right font-medium text-ink-soft">
                            {conv !== "—" ? `${conv}%` : "—"}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <Link
                              to={`/seller/products/${p.productId}/edit`}
                              className="text-xs font-semibold text-accent hover:underline"
                            >
                              Sửa
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
