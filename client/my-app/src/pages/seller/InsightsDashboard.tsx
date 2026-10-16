import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Package,
  Search,
  ShieldAlert,
  ShoppingBag,
} from "lucide-react";
import type { InsightOverview } from "../../api/insights";

const format = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const colors = [
  "#b38b38",
  "#547f74",
  "#788cab",
  "#a18aa8",
  "#c17c59",
  "#be6262",
  "#8b929c",
];
const statuses: Record<string, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  PICKUP_PENDING: "Chờ lấy hàng",
  SHIPPING: "Đang giao",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã hủy",
  RETURNED: "Đã trả",
  PENDING_PAYMENT: "Chờ thanh toán",
  PENDING_CONFIRMATION: "Chờ xác nhận",
  PENDING_PICKUP: "Chờ lấy hàng",
};
const panel = "min-w-0 rounded-2xl border border-line bg-white p-5 lg:p-6";
const control = "rounded-lg border border-line bg-white px-3 py-2 text-sm";

export function InsightsDashboard({ data }: { data: InsightOverview }) {
  const [metric, setMetric] = useState<"orders" | "value">("orders");
  const [tab, setTab] = useState<"signals" | "products">("signals");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const signals = data.evidence.filter((e) => e.signal);
  const filtered = signals.filter(
    (e) =>
      (filter === "all" || e.id.startsWith(filter)) &&
      `${e.title} ${e.id} ${Object.values(e.values).join(" ")}`
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi")),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 8));
  const currentPage = Math.min(page, pages);
  const groups =
    metric === "orders"
      ? [
          {
            label: "Phát sinh",
            current: data.current.total,
            previous: data.previous.total,
          },
          {
            label: "Đã giao",
            current: data.current.delivered,
            previous: data.previous.delivered,
          },
          {
            label: "Đã hủy",
            current: data.current.cancelled,
            previous: data.previous.cancelled,
          },
          {
            label: "Đã trả",
            current: data.current.returned,
            previous: data.previous.returned,
          },
        ]
      : [
          {
            label: "Giá trị đã giao",
            current: data.current.deliveredValue,
            previous: data.previous.deliveredValue,
          },
        ];
  const max = Math.max(1, ...groups.flatMap((g) => [g.current, g.previous]));
  const daily = data.daily ?? [];
  const dailyMax = Math.max(
    1,
    ...daily.flatMap((d) =>
      metric === "orders"
        ? [d.orders, d.previousOrders]
        : [d.value, d.previousValue],
    ),
  );
  const dayLabel = (value: string) =>
    new Date(value).toLocaleDateString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
    });
  const distribution = Object.entries(data.current.statuses).filter(
    ([, n]) => n > 0,
  );
  let offset = 0;
  const arcs = distribution.map(([status, count], i) => {
    const length = (count / data.current.total) * 100;
    const item = {
      status,
      count,
      length,
      offset,
      color: colors[i % colors.length],
    };
    offset += length;
    return item;
  });
  return (
    <div className="space-y-5">
      <section className={panel} aria-label="Diễn biến theo ngày">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Diễn biến theo ngày</h2>
            <p className="mt-1 text-xs text-ink-soft">
              Theo ngày tạo đơn · So sánh từng ngày với kỳ trước
            </p>
          </div>
          <select
            aria-label="Chỉ số theo ngày"
            className={control}
            value={metric}
            onChange={(e) => setMetric(e.target.value as "orders" | "value")}
          >
            <option value="orders">Đơn phát sinh</option>
            <option value="value">Giá trị đã giao</option>
          </select>
        </div>
        <div className="mt-4 flex gap-5 text-xs">
          <span className="text-accent">● Kỳ này</span>
          <span className="text-slate-400">● Kỳ trước</span>
          <span>{metric === "orders" ? "Đơn vị: đơn" : "Đơn vị: VND"}</span>
        </div>
        <div className="mt-5 overflow-x-auto">
          <div
            className="flex h-48 min-w-[480px] items-end gap-2 border-b border-line"
            role="img"
            aria-label={`Biểu đồ ${metric === "orders" ? "đơn phát sinh" : "giá trị đã giao"} theo ngày; số liệu chi tiết ở bảng bên dưới`}
          >
            {daily.map((d) => (
              <div
                key={d.date}
                className="flex h-full min-w-0 flex-1 flex-col justify-end"
                title={`${dayLabel(d.date)}: ${format(metric === "orders" ? d.orders : d.value)}; ${dayLabel(d.previousDate)}: ${format(metric === "orders" ? d.previousOrders : d.previousValue)}`}
              >
                <div className="flex h-40 items-end justify-center gap-1">
                  {[
                    metric === "orders" ? d.orders : d.value,
                    metric === "orders" ? d.previousOrders : d.previousValue,
                  ].map((v, i) => (
                    <div
                      key={i}
                      className={`w-2/5 rounded-t ${i === 0 ? "bg-accent" : "bg-slate-200"}`}
                      style={{
                        height: v === 0 ? 0 : `${(v / dailyMax) * 100}%`,
                      }}
                    />
                  ))}
                </div>
                <span className="mt-2 truncate text-center text-[10px] text-ink-soft">
                  {dayLabel(d.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
        {!daily.length ? (
          <p className="mt-3 text-sm text-ink-soft">
            Chưa có dữ liệu theo ngày.
          </p>
        ) : (
          daily.every((d) => d.orders === 0 && d.previousOrders === 0) && (
            <p className="mt-3 text-sm text-ink-soft">
              Không có đơn đủ điều kiện trong hai kỳ. Các ngày đều bằng 0.
            </p>
          )
        )}
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer">Xem số liệu từng ngày</summary>
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-left">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Kỳ này</th>
                  <th>Ngày kỳ trước</th>
                  <th>Kỳ trước</th>
                </tr>
              </thead>
              <tbody>
                {daily.map((d) => (
                  <tr key={d.date} className="border-t border-line">
                    <td className="py-2">{dayLabel(d.date)}</td>
                    <td>{format(metric === "orders" ? d.orders : d.value)}</td>
                    <td>{dayLabel(d.previousDate)}</td>
                    <td>
                      {format(
                        metric === "orders"
                          ? d.previousOrders
                          : d.previousValue,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className={panel} aria-label="So sánh hai kỳ">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-semibold">
                <BarChart3 size={18} className="text-accent" /> Hiệu quả kinh
                doanh
              </h2>
              <p className="mt-1 text-xs text-ink-soft">
                So sánh hai kỳ {data.days} ngày liền nhau
              </p>
            </div>
            <select
              aria-label="Chỉ số biểu đồ"
              className={control}
              value={metric}
              onChange={(e) => setMetric(e.target.value as "orders" | "value")}
            >
              <option value="orders">Số đơn hàng</option>
              <option value="value">Giá trị đã giao</option>
            </select>
          </div>
          <div className="mt-5 flex gap-5 text-xs text-ink-soft">
            <span className="flex items-center gap-2">
              <i className="h-2.5 w-2.5 rounded-sm bg-[#b38b38]" />
              Kỳ này
            </span>
            <span className="flex items-center gap-2">
              <i className="h-2.5 w-2.5 rounded-sm bg-[#d5dce3]" />
              Kỳ trước
            </span>
            <span className="ml-auto">
              {metric === "value" ? "Đơn vị: VND" : "Đơn vị: đơn"}
            </span>
          </div>
          <div className="mt-6 space-y-5">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="mb-2 text-xs font-medium">{g.label}</p>
                {[
                  { value: g.current, label: "Kỳ này", color: "#b38b38" },
                  { value: g.previous, label: "Kỳ trước", color: "#d5dce3" },
                ].map((bar) => (
                  <div
                    key={bar.label}
                    className="mb-1.5 grid grid-cols-[1fr_100px] items-center gap-3"
                  >
                    <div
                      className="h-4 overflow-hidden rounded bg-stone-50"
                      role="img"
                      aria-label={`${g.label}, ${bar.label}: ${format(bar.value)}`}
                    >
                      <div
                        className="h-full rounded transition-all duration-300"
                        style={{
                          width: `${(bar.value / max) * 100}%`,
                          background: bar.color,
                        }}
                      />
                    </div>
                    <span className="text-right text-xs tabular-nums">
                      {format(bar.value)}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-5 border-t border-line pt-3 text-xs leading-5 text-ink-soft">
            {groups.every((g) => g.current === 0 && g.previous === 0)
              ? "Chưa có dữ liệu đủ điều kiện để so sánh chỉ số này. "
              : ""}
            Phân kỳ theo ngày tạo đơn; trạng thái là trạng thái hiện tại. Giá
            trị đã giao không phải lợi nhuận hay tiền đối soát.
          </p>
        </section>
        <section className={panel} aria-label="Cơ cấu đơn hàng">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShoppingBag size={18} className="text-accent" /> Cơ cấu đơn hàng
          </h2>
          <p className="mt-1 text-xs text-ink-soft">
            Đơn phát sinh trong kỳ đang chọn
          </p>
          <div className="relative mx-auto my-5 h-44 w-44">
            <svg
              viewBox="0 0 42 42"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={
                arcs.length
                  ? arcs
                      .map(
                        (a) => `${statuses[a.status] ?? a.status}: ${a.count}`,
                      )
                      .join(", ")
                  : "Chưa có đơn đủ điều kiện trong kỳ"
              }
            >
              <circle
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke="#f0efec"
                strokeWidth="5"
              />
              {arcs.map((a) => (
                <circle
                  key={a.status}
                  cx="21"
                  cy="21"
                  r="15.9155"
                  fill="none"
                  stroke={a.color}
                  strokeWidth="5"
                  strokeDasharray={`${a.length} ${100 - a.length}`}
                  strokeDashoffset={-a.offset}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <strong className="text-3xl tabular-nums">
                {format(data.current.total)}
              </strong>
              <span className="mt-1 text-xs text-ink-soft">tổng đơn</span>
            </div>
          </div>
          {!arcs.length && (
            <p className="text-center text-sm text-ink-soft">
              Chưa có đơn đủ điều kiện trong kỳ.
            </p>
          )}
          <div className="space-y-2">
            {arcs.map((a) => (
              <div key={a.status} className="flex items-center gap-2 text-sm">
                <i
                  className="h-2 w-2 rounded-full"
                  style={{ background: a.color }}
                />
                <span className="flex-1">{statuses[a.status] ?? a.status}</span>
                <strong>{a.count}</strong>
                <span className="w-16 text-right text-xs text-ink-soft">
                  {format(a.length)}%
                </span>
              </div>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
            {[
              ["Tỷ lệ hủy", data.current.cancelled, data.current.cancelRatio],
              ["Tỷ lệ trả", data.current.returned, data.current.returnRatio],
            ].map(([label, count, ratio]) => (
              <div key={String(label)}>
                <p className="text-xs text-ink-soft">{label}</p>
                <p className="mt-1 font-semibold">
                  {ratio === null ? "—" : `${format(Number(ratio) * 100)}%`}
                </p>
                <p className="text-xs text-ink-soft">
                  {count} / {data.current.total} đơn
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <Package size={18} className="text-accent" /> Theo dõi sản phẩm &
            vận hành
          </h2>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800">
            {signals.length} tín hiệu theo quy tắc · Không phải kết luận AI
          </span>
        </div>
        <div
          className="mt-5 flex gap-5 border-b border-line"
          role="tablist"
          aria-label="Bảng thống kê"
        >
          {(
            [
              { id: "signals", label: "Cần rà soát" },
              { id: "products", label: "Top sản phẩm đã giao" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`border-b-2 pb-3 text-sm font-medium ${tab === t.id ? "border-accent text-accent" : "border-transparent text-ink-soft"}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "signals" ? (
          <>
            <div className="my-4 flex flex-wrap gap-3">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-3">
                <Search size={16} className="shrink-0 text-ink-soft" />
                <input
                  aria-label="Tìm tín hiệu"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm tín hiệu, mã sản phẩm hoặc SKU…"
                  className="min-w-0 w-full bg-transparent py-2 text-sm outline-none"
                />
              </label>
              <select
                aria-label="Loại tín hiệu"
                className={control}
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Tất cả tín hiệu</option>
                <option value="LOW_">Tồn thấp</option>
                <option value="UNSOLD_">Có tồn, chưa bán</option>
                <option value="CANCEL">Đơn hủy</option>
                <option value="RETURN">Đơn trả</option>
                <option value="DECLINE">Giá trị giảm</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <caption className="sr-only">
                  Tín hiệu từ số liệu shop hiện tại
                </caption>
                <thead className="bg-stone-50 text-xs text-ink-soft">
                  <tr>
                    {[
                      "Tín hiệu / bằng chứng",
                      "Đối tượng",
                      "Số liệu",
                      "Xem chi tiết",
                    ].map((h) => (
                      <th key={h} className="px-3 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered
                    .slice((currentPage - 1) * 8, currentPage * 8)
                    .map((e) => (
                      <tr
                        key={e.id}
                        className="border-b border-line last:border-0"
                      >
                        <td className="max-w-xs px-3 py-4">
                          <p className="font-medium">{e.title}</p>
                          <span className="text-xs text-ink-soft">{e.id}</span>
                        </td>
                        <td className="px-3 py-4">
                          {e.values.skuId
                            ? `SKU #${e.values.skuId}`
                            : e.values.productId
                              ? `SP #${e.values.productId}`
                              : "Toàn shop"}
                        </td>
                        <td className="px-3 py-4 tabular-nums">
                          {e.values.stock !== undefined
                            ? `Tồn: ${e.values.stock}`
                            : e.values.ratio !== undefined
                              ? `${e.values.count}/${e.values.denominator} đơn · ${format(Number(e.values.ratio) * 100)}%`
                              : e.values.changePercent !== undefined
                                ? `${format(Number(e.values.changePercent))}%`
                                : "Xem bằng chứng"}
                        </td>
                        <td className="px-3 py-4">
                          <Link
                            className="font-medium text-accent underline underline-offset-4"
                            to={
                              e.values.productId
                                ? `/seller/products/${e.values.productId}/edit`
                                : `/seller/${e.target}`
                            }
                          >
                            Mở {e.target === "orders" ? "đơn hàng" : "sản phẩm"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && (
              <div className="py-10 text-center text-sm text-ink-soft">
                <ShieldAlert className="mx-auto mb-2" size={24} />
                {signals.length
                  ? "Không có tín hiệu phù hợp bộ lọc."
                  : "Chưa có tín hiệu đạt ngưỡng rà soát."}
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-soft">
              <span>
                {filtered.length} tín hiệu · Trang {currentPage}/{pages}
              </span>
              <div className="flex gap-2">
                <button
                  className={`${control} disabled:opacity-40`}
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Trước
                </button>
                <button
                  className={`${control} disabled:opacity-40`}
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Sau
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <caption className="sr-only">
                Top sản phẩm theo số lượng đã giao, tối đa năm sản phẩm
              </caption>
              <thead className="bg-stone-50 text-xs text-ink-soft">
                <tr>
                  <th className="p-3">Sản phẩm</th>
                  <th className="p-3 text-right">Đã giao</th>
                  <th className="p-3 text-right">Giá trị sản phẩm</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.map((p, i) => (
                  <tr key={p.productId} className="border-b border-line">
                    <td className="p-3">
                      <Link
                        className="font-medium hover:underline"
                        to={`/seller/products/${p.productId}/edit`}
                      >
                        {i + 1}. {p.name || `Sản phẩm #${p.productId}`}
                      </Link>
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {format(p.quantity)}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {format(p.value)}đ
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.topProducts.length && (
              <p className="py-10 text-center text-sm text-ink-soft">
                Chưa có sản phẩm đã giao trong kỳ. Đơn hủy và trả không được
                tính vào bảng này.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
