import clsx from 'clsx';
import { formatVND } from '@/utils/format';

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
        <span className="tnum text-sm text-ink-soft">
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
              className="group relative flex h-full flex-1 flex-col items-center gap-1"
              title={`${fullLabel}: ${formatVND(point.revenue)} (${point.count} đơn)`}
            >
              <div className="flex w-full flex-1 items-end">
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
              </div>
              <span
                className={clsx(
                  'text-[11px] tabular-nums',
                  i % 2 === 0 ? 'text-ink-soft' : 'text-transparent',
                )}
              >
                {day ? day.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : point.label}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-sm text-ink-soft">
        Chỉ tính đơn <span className="font-semibold text-success">Đã giao</span> —
        đơn hủy/trả hàng không tính vào doanh thu.
      </p>
    </div>
  );
}
