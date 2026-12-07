import { Sparkles } from 'lucide-react';
import clsx from 'clsx';

/** Nhãn nhỏ đánh dấu nội dung do AI tạo; `rule` = dựng từ thống kê khi chưa cấu hình AI. */
export function AiBadge({ rule = false, className }: { rule?: boolean; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
        rule ? 'border-line-strong bg-paper-emit text-ink-soft' : 'border-gold/40 bg-gold-soft text-gold-strong',
        className,
      )}
      title={rule ? 'Tổng hợp tự động từ dữ liệu đánh giá' : 'Nội dung do AI tóm tắt từ dữ liệu thật của sàn'}
    >
      <Sparkles size={11} aria-hidden />
      {rule ? 'Tự động' : 'AI'}
    </span>
  );
}

export function Stars({ value, size = 12 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center" aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
            fill={i <= Math.round(value) ? 'var(--gold)' : 'var(--line)'}
          />
        </svg>
      ))}
    </span>
  );
}
