import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { manageReturnsControllerAiReview } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { formatDateTime } from '../../../shared/lib/format';
import { Button } from '../../../shared/ui/Button';

type Review = Awaited<ReturnType<typeof manageReturnsControllerAiReview>>['data'];

const SUGGESTION: Record<Review['suggestion'], { text: string; cls: string }> = {
  APPROVE_RETURN: { text: 'Nghiêng về chấp nhận cho trả hàng', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECT: { text: 'Nghiêng về giữ quyết định từ chối', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  UNCLEAR: { text: 'Chưa đủ dữ kiện để nghiêng về bên nào', cls: 'bg-paper-emit text-ink border-line' },
};

const LEANING: Record<Review['signals'][number]['leaning'], { text: string; cls: string }> = {
  BUYER: { text: 'Có lợi cho người mua', cls: 'text-emerald-700' },
  SHOP: { text: 'Có lợi cho shop', cls: 'text-amber-800' },
  NEUTRAL: { text: 'Cần lưu ý', cls: 'text-ink-soft' },
};

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{title}</div>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

/** Admin: AI đọc hồ sơ khiếu nại và đề xuất hướng phân xử. Chỉ để tham khảo, nút phân xử vẫn do admin bấm. */
export function AiDisputeReview({ returnId }: { returnId: number }) {
  const m = useMutation({
    mutationFn: () => manageReturnsControllerAiReview(returnId).then((r) => r.data),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const r = m.data;
  return (
    <section className="rounded-lg border border-accent/30 bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Sparkles size={17} className="text-accent" /> AI hỗ trợ phân xử
        </h2>
        <Button className="btn--sm" loading={m.isPending} onClick={() => m.mutate()}>
          {r ? 'Phân tích lại' : 'Phân tích hồ sơ'}
        </Button>
      </div>
      {!r && !m.isPending && (
        <p className="mt-2 text-sm text-ink-soft">
          AI đọc lý do, phản hồi của shop, lịch sử trả hàng của hai bên, tin nhắn và vận đơn, rồi tóm tắt và đề xuất. Thông tin liên hệ được che trước khi gửi. AI không xem được ảnh/video.
        </p>
      )}
      {r && (
        <div className="mt-3 space-y-3">
          <div className={clsx('rounded-md border px-3 py-2 text-sm font-semibold', SUGGESTION[r.suggestion].cls)}>{SUGGESTION[r.suggestion].text}</div>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{r.summary}</p>
          <List title="Điểm mâu thuẫn" items={r.conflicts} />
          <List title="Lý do" items={r.reasons} />
          <List title="Admin nên tự kiểm tra" items={r.checks} />
          {r.signals.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Tín hiệu hệ thống tính theo luật</div>
              <ul className="mt-1 space-y-1 text-sm">
                {r.signals.map((s) => (
                  <li key={s.key} className="flex gap-2">
                    <span className={clsx('shrink-0 font-medium', LEANING[s.leaning].cls)}>{LEANING[s.leaning].text}:</span>
                    <span className="text-ink">{s.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-ink-soft">
            {r.source === 'AI' ? `Tạo bởi AI (${r.model})` : 'AI chưa khả dụng, kết quả tính theo luật'} · {formatDateTime(r.generatedAt)} · chỉ để tham khảo, quyết định cuối là của admin.
          </p>
        </div>
      )}
    </section>
  );
}
