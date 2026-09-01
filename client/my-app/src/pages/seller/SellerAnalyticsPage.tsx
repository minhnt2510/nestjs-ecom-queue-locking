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
  ShoppingBag,
  Star,
  TrendingUp,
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

  return (
    <div className="space-y-6">
      {/* Header & Filter */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Phân tích hiệu suất kinh doanh</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Theo dõi lưu lượng truy cập, tỷ lệ chuyển đổi, doanh thu và chất
            lượng phục vụ
          </p>
        </div>

        {/* Time range selector */}
        <div className="inline-flex rounded-lg border border-line bg-white p-1 shadow-xs">
          {TIME_RANGES.map((range) => (
            <button
              key={range.value}
              type="button"
              onClick={() => setDays(range.value)}
              className={clsx(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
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
        <div className="rounded-lg bg-white p-12 text-center text-sm text-ink-soft shadow-[var(--shadow-card)]">
          Đang tải dữ liệu phân tích…
        </div>
      ) : isError || !data ? (
        <div className="rounded-lg bg-white p-12 text-center text-sm text-error shadow-[var(--shadow-card)]">
          Không thể tải dữ liệu phân tích. Vui lòng thử lại sau.
        </div>
      ) : (
        <>
          {/* Cảnh báo kinh doanh */}
          {alerts.length > 0 ? (
            <div className="space-y-2">
              {alerts.map((alert, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900"
                >
                  <AlertTriangle
                    className="size-5 shrink-0 text-amber-600"
                    aria-hidden
                  />
                  <p className="font-medium">{alert.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800">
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {/* 1. Doanh thu */}
            <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">
                  Doanh thu giao thành công
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent">
                  <CircleDollarSign size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 text-2xl font-extrabold text-ink">
                {formatVND(revenue?.delivered ?? 0)}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Đang chờ:{" "}
                <span className="font-semibold text-accent">
                  {formatVND(revenue?.pending ?? 0)}
                </span>
              </p>
            </div>

            {/* 2. Lượt xem */}
            <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">
                  Lượt xem sản phẩm
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-blue-50 text-blue-600">
                  <Eye size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 text-2xl font-extrabold text-ink">
                {(views?.total ?? 0).toLocaleString("vi-VN")}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                14 ngày gần nhất:{" "}
                {viewsSeries
                  .reduce((s, d) => s + d.views, 0)
                  .toLocaleString("vi-VN")}{" "}
                lượt
              </p>
            </div>

            {/* 3. Đơn hàng */}
            <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">
                  Đơn đã giao / Tổng
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <ShoppingBag size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 text-2xl font-extrabold text-ink">
                {orders?.delivered ?? 0}{" "}
                <span className="text-base font-normal text-ink-soft">
                  / {orders?.total ?? 0}
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {orders?.pending ?? 0} đang chờ · {orders?.cancelled ?? 0} đã
                hủy
              </p>
            </div>

            {/* 4. Tỷ lệ chuyển đổi */}
            <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">
                  Tỷ lệ chuyển đổi
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-purple-50 text-purple-600">
                  <Percent size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 text-2xl font-extrabold text-ink">
                {((data.conversionRate ?? 0) * 100).toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Đơn thành công trên tổng lượt xem
              </p>
            </div>

            {/* 5. Đánh giá */}
            <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-soft">
                  Đánh giá trung bình
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-amber-50 text-amber-600">
                  <Star size={16} aria-hidden />
                </span>
              </div>
              <p className="tnum mt-3 text-2xl font-extrabold text-ink">
                {(rating?.average ?? 0).toFixed(1)}{" "}
                <span className="text-base font-normal text-ink-soft">
                  / 5.0
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {rating?.count ?? 0} đánh giá từ khách mua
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
