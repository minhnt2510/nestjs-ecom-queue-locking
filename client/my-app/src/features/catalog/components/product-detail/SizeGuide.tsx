import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { MessageCircle, Ruler } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { SIZE_CHARTS, type SizeGuideKind } from '@/features/catalog/constants/sizeGuides';

/** Nút mở "Bảng quy đổi kích cỡ" đặt cạnh nhãn phân loại size. */
export function SizeGuideButton({ kind, shopId, productId }: { kind: SizeGuideKind; shopId?: number | null; productId?: number }) {
  const [open, setOpen] = useState(false);
  const chart = SIZE_CHARTS[kind];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
      >
        <Ruler size={13} aria-hidden />
        Bảng quy đổi kích cỡ
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Bảng quy đổi kích cỡ · ${chart.title}`} maxWidth="max-w-2xl">
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-ink text-left text-white">
              <tr>
                {chart.head.map((h) => (
                  <th key={h} className="px-3 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((row, i) => (
                <tr key={row[0]} className={clsx(i % 2 ? 'bg-paper-emit/60' : 'bg-white')}>
                  {row.map((cell, j) => (
                    <td key={j} className={clsx('tnum px-3 py-2', j === 0 ? 'font-bold text-accent' : 'text-ink')}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink">Cách đo</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              {chart.howTo.map((t) => (
                <li key={t} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink">Lời khuyên của xưởng</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              {chart.tips.map((t) => (
                <li key={t} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 rounded-md bg-accent-soft px-3 py-2 text-xs leading-relaxed text-accent">
          Đổi size miễn phí trong 7 ngày nếu sản phẩm chưa qua sử dụng.{' '}
          {shopId ? (
            <Link
              to={`/chat?sellerId=${shopId}${productId ? `&productId=${productId}` : ''}`}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
            >
              <MessageCircle size={12} aria-hidden /> Gửi số đo cho shop để được tư vấn
            </Link>
          ) : null}
        </p>
      </Dialog>
    </>
  );
}
