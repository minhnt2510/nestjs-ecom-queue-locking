import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { manageReturnsControllerAiReview } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { formatDateTime } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { tr } from '@/lib/i18n';

type Review = Awaited<ReturnType<typeof manageReturnsControllerAiReview>>['data'];

const SUGGESTION: Record<Review['suggestion'], { text: string; cls: string }> = {
  APPROVE_RETURN: { text: tr('returns.nghieng_ve_chap_nhan_cho_tra'), cls: 'bg-success/10 text-success border-success/30' },
  REJECT: { text: tr('returns.nghieng_ve_giu_quyet_dinh_tu'), cls: 'bg-gold-soft text-gold-strong border-gold/30' },
  UNCLEAR: { text: tr('returns.chua_du_du_kien_de_nghieng'), cls: 'bg-paper-emit text-ink border-line' },
};

const LEANING: Record<Review['signals'][number]['leaning'], { text: string; cls: string }> = {
  BUYER: { text: tr('returns.co_loi_cho_nguoi_mua'), cls: 'text-success' },
  SHOP: { text: tr('returns.co_loi_cho_shop'), cls: 'text-gold-strong' },
  NEUTRAL: { text: tr('returns.can_luu_y'), cls: 'text-ink-soft' },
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
          <Sparkles size={17} className="text-accent" /> {tr('returns.ai_ho_tro_phan_xu')}
        </h2>
        <Button className="btn--sm" loading={m.isPending} onClick={() => m.mutate()}>
          {r ? tr('returns.phan_tich_lai') : tr('returns.phan_tich_ho_so')}
        </Button>
      </div>
      {!r && !m.isPending && (
        <p className="mt-2 text-sm text-ink-soft">
          {tr('returns.ai_doc_ly_do_phan_hoi')}
        </p>
      )}
      {r && (
        <div className="mt-3 space-y-3">
          <div className={clsx('rounded-md border px-3 py-2 text-sm font-semibold', SUGGESTION[r.suggestion].cls)}>{SUGGESTION[r.suggestion].text}</div>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{r.summary}</p>
          <List title={tr('returns.diem_mau_thuan')} items={r.conflicts} />
          <List title={tr('returns.ly_do')} items={r.reasons} />
          <List title={tr('returns.admin_nen_tu_kiem_tra')} items={r.checks} />
          {r.signals.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{tr('returns.tin_hieu_he_thong_tinh_theo')}</div>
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
            {r.source === 'AI' ? tr('returns.tao_boi_ai', { model: r.model }) : tr('returns.ai_chua_kha_dung_ket_qua')} · {formatDateTime(r.generatedAt)} {tr('returns.chi_de_tham_khao_quyet_dinh')}
          </p>
        </div>
      )}
    </section>
  );
}
