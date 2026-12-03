import clsx from 'clsx';
import { CheckCircle2, XCircle } from 'lucide-react';
import { orderStatusLabel } from '@/utils/format';
import { tr } from '@/lib/i18n';

const TIMELINE = [
  'PENDING_CONFIRMATION',
  'PENDING_PICKUP',
  'PENDING_DELIVERY',
  'DELIVERED',
] as const;

/** Timeline trạng thái đơn hàng — dùng chung cho người mua và seller/admin. */
export function OrderStatusTimeline({ status }: { status: string }) {
  // GĐ3: giao thất bại vẫn ở chặng "Đang giao" (chờ giao lại hoặc hoàn hàng).
  const failed = status === 'DELIVERY_FAILED';
  const index = failed ? 2 : TIMELINE.indexOf(status as (typeof TIMELINE)[number]);
  const terminal = status === 'CANCELLED' || status === 'RETURNED';

  return (
    <div className="mt-4">
      <div className="flex items-center">
        {TIMELINE.map((step, i) => {
          const done = index >= i;
          const isCurrent = index === i;
          return (
            <div key={step} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center">
                <span
                  className={clsx(
                    'grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold',
                    done ? 'bg-success text-white' : 'bg-line text-ink-soft',
                  )}
                >
                  {done ? <CheckCircle2 size={14} /> : i + 1}
                </span>
                <span
                  className={clsx(
                    'mt-1 w-16 text-center text-[10px] leading-tight',
                    isCurrent ? 'font-bold text-ink' : 'text-ink-soft',
                  )}
                >
                  {orderStatusLabel(step)}
                </span>
              </div>
              {i < TIMELINE.length - 1 && (
                <span
                  className={clsx(
                    'mx-1 mb-4 h-0.5 flex-1 rounded-full',
                    index > i ? 'bg-success' : 'bg-line',
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      {failed && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-error">
          <XCircle size={14} aria-hidden />
          {tr('orders.giao_hang_that_bai_cho_giao')}
        </p>
      )}
      {terminal && (
        <p
          className={clsx(
            'mt-3 flex items-center gap-1.5 text-xs font-semibold',
            status === 'CANCELLED' ? 'text-error' : 'text-ink-soft',
          )}
        >
          <XCircle size={14} aria-hidden />
          {orderStatusLabel(status)} {tr('orders.don_da_ket_thuc_o_trang')}
        </p>
      )}
    </div>
  );
}
