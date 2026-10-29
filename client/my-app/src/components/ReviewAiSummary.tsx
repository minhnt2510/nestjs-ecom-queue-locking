import { Sparkles, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useReviewControllerSummary } from '../api/hooks';

/** "Khách hàng nói gì": AI tóm tắt đánh giá của sản phẩm. Chỉ hiện khi đã có bản tóm tắt. */
export function ReviewAiSummary({ productId }: { productId: number }) {
  const q = useReviewControllerSummary(productId, { query: { select: (res) => res.data, staleTime: 5 * 60_000 } });
  const s = q.data;
  if (!s || !s.summary || (s.status !== 'READY' && s.status !== 'UPDATING')) return null;
  return (
    <div className="mt-4 rounded-lg border border-accent/25 bg-accent/5 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Sparkles size={16} className="text-accent" /> Khách hàng nói gì
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-ink">{s.summary}</p>
      {(s.pros.length > 0 || s.cons.length > 0) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {s.pros.length > 0 && (
            <ul className="space-y-1 text-sm text-ink">
              {s.pros.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <ThumbsUp size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          )}
          {s.cons.length > 0 && (
            <ul className="space-y-1 text-sm text-ink">
              {s.cons.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <ThumbsDown size={14} className="mt-0.5 shrink-0 text-amber-600" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">Tóm tắt bởi AI từ {s.reviewCount} đánh giá của người mua, có thể chưa đầy đủ.</p>
    </div>
  );
}
