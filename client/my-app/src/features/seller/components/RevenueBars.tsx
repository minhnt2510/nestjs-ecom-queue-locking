import clsx from 'clsx';
import { formatVND } from '../../../shared/lib/format';

export interface RevenuePoint {
  label: string;
  revenue: number;
  count: number;
  isToday?: boolean;
}

/** Biểu đồ cột doanh thu theo ngày — CSS thuần, không dependency. */
export function RevenueBars({ data, title = 'Doanh thu theo thời gian' }: { data: RevenuePoint[]; title?: string }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);
  const total = data.reduce((s, d) => s + d.revenue, 0);

  return (
    <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        <span className="tnum text-xs text-ink-soft">
          Tổng: <span className="font-bold text-accent">{formatVND(total)}</span>
        </span>
      </div>

      <div
        className="mt-4 flex h-32 items-end gap-1.5"
        role="img"
        aria-label={title}
      >
        {data.map((point, i) => {
          const height = point.revenue > 0 ? Math.max((point.revenue / max) * 100, 4) : 2;
          const day = point.label.includes('-') ? new Date(`${point.label}T00:00:00`) : null;
          const fullLabel = day ? day.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }) : point.label;
          return (
            <div
              key={point.label}
              className="group relative flex flex-1 flex-col items-center gap-1"
              title={`${fullLabel}: ${formatVND(point.revenue)} (${point.count} đơn)`}
            >
              <span
                className={clsx(
                  'w-full rounded-sm transition-colors',
                  point.revenue > 0
                    ? point.isToday
                      ? 'bg-gold'
                      : 'bg-accent/70 group-hover:bg-accent'
                    : 'bg-line',
                )}
                style={{ height: `${height}%` }}
              />
              <span
                className={clsx(
                  'text-[9px] tabular-nums',
                  i % 2 === 0 ? 'text-ink-soft' : 'text-transparent',
                )}
              >
                {day ? day.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : point.label}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-ink-soft">
        Chỉ tính đơn <span className="font-semibold text-success">Đã giao</span> —
        đơn hủy/trả hàng không tính vào doanh thu.
      </p>
    </div>
  );
}

/** Gom doanh thu theo 14 ngày gần đây từ danh sách đơn. */
export function buildRevenueSeries(
  orders: Array<{ status: string; createdAt: string; snapshots: Array<{ price: number; quantity: number }> }>,
): RevenuePoint[] {
  const days: RevenuePoint[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push({
      label: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
      revenue: 0,
      count: 0,
      isToday: i === 0,
    });
  }
  const keyOf = (iso: string) => iso.slice(0, 10);
  const dayKeys = days.map((_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (13 - i));
    return keyOf(d.toISOString());
  });

  for (const order of orders) {
    if (order.status !== 'DELIVERED') continue;
    const idx = dayKeys.indexOf(keyOf(order.createdAt));
    if (idx < 0) continue;
    const total = order.snapshots.reduce(
      (s, snap) => s + snap.price * snap.quantity,
      0,
    );
    days[idx].revenue += total;
    days[idx].count += 1;
  }
  return days;
}
