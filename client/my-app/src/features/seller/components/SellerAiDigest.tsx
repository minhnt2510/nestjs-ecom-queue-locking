import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useSellerAssistantControllerDigest } from '../../../api/hooks';

const LEVEL = {
  HIGH: { label: 'Gấp', cls: 'bg-red-50 text-error border-red-200' },
  MEDIUM: { label: 'Nên làm', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  LOW: { label: 'Gợi ý', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
} as const;

/**
 * Thẻ "Gợi ý hôm nay" trên trang chủ người bán: việc cần ưu tiên do hệ thống tính theo luật
 * (đơn quá hạn, hàng sắp hết theo tốc độ bán, trả hàng sắp hết hạn…) và một nhận định ngắn do AI viết.
 */
export function SellerAiDigest() {
  const digestQuery = useSellerAssistantControllerDigest({ query: { select: (res) => res.data, staleTime: 5 * 60_000 } });
  const d = digestQuery.data;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles size={16} className="text-gold" aria-hidden /> Gợi ý hôm nay từ trợ lý
        </p>
        {d && <span className="text-[11px] text-ink-soft">{d.model === 'rule-based' ? 'Tự động theo dữ liệu' : 'Nhận định bởi AI'}</span>}
      </div>
      {digestQuery.isPending ? (
        <p className="mt-3 text-sm text-ink-soft">Đang phân tích dữ liệu shop…</p>
      ) : digestQuery.isError || !d ? (
        <p className="mt-3 text-sm text-ink-soft">Chưa lấy được gợi ý. Thử tải lại trang sau.</p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink">{d.summary}</p>
          {d.suggestions.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {d.suggestions.map((s) => (
                <li key={s.key}>
                  <Link to={s.link} className="group flex items-start gap-3 py-2.5">
                    <span className={clsx('mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase', LEVEL[s.level].cls)}>
                      {LEVEL[s.level].label}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink group-hover:text-accent">{s.title}</span>
                      <span className="block text-xs text-ink-soft">{s.detail}</span>
                    </span>
                    <ArrowRight size={14} className="mt-1 shrink-0 text-ink-soft group-hover:text-accent" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
