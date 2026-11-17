import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { manageReconciliationControllerReconciliation, useManageReconciliationControllerReconciliation } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { formatDateTime, formatVND } from '../../../shared/lib/format';

type Report = Awaited<ReturnType<typeof manageReconciliationControllerReconciliation>>['data'];
type Check = Report['checks'][number];

function CheckCard({ c }: { c: Check }) {
  const ok = c.count === 0;
  const Icon = ok ? CheckCircle2 : c.severity === 'ERROR' ? AlertTriangle : Clock;
  return (
    <article
      className={clsx(
        'rounded-lg border bg-white p-4 shadow-[var(--shadow-card)]',
        ok ? 'border-line' : c.severity === 'ERROR' ? 'border-red-200' : 'border-amber-200',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Icon size={18} className={clsx('mt-0.5 shrink-0', ok ? 'text-emerald-600' : c.severity === 'ERROR' ? 'text-error' : 'text-amber-600')} aria-hidden />
          <div>
            <h2 className="font-semibold text-ink">{c.title}</h2>
            <p className="mt-0.5 text-sm text-ink-soft">{c.description}</p>
          </div>
        </div>
        <div className="text-right">
          <p className={clsx('tnum text-lg font-bold', ok ? 'text-emerald-700' : c.severity === 'ERROR' ? 'text-error' : 'text-amber-700')}>
            {ok ? 'Khớp' : c.severity === 'ERROR' ? `${c.count} chỗ lệch` : `${c.count} việc chờ`}
          </p>
          {!ok && c.amount !== null && <p className="tnum text-xs text-ink-soft">{formatVND(c.amount)}</p>}
        </div>
      </div>
      {c.items.length > 0 && (
        <ul className="mt-3 divide-y divide-paper-emit border-t border-paper-emit text-sm">
          {c.items.map((it, i) => (
            <li key={`${it.label}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <b className="text-ink">{it.label}</b> <span className="text-ink-soft">· {it.detail}</span>
              </span>
              {it.link && (
                <Link to={it.link} className="text-xs font-semibold text-accent hover:underline">
                  Xem
                </Link>
              )}
            </li>
          ))}
          {c.count > c.items.length && <li className="py-2 text-xs text-ink-soft">… và {c.count - c.items.length} dòng khác</li>}
        </ul>
      )}
    </article>
  );
}

/** Admin: đối soát tài chính (chỉ đọc) — ví shop, doanh thu, giao dịch VNPAY, hoàn tiền đang chờ. */
export function AdminReconciliationPage() {
  const q = useManageReconciliationControllerReconciliation({ query: { select: (res) => res.data } });
  const r = q.data;
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Đối soát tài chính</h1>
          <p className="mt-1 text-sm text-ink-soft">Kiểm tra chỉ đọc, không sửa dữ liệu. Lệch số liệu cần điều tra; việc chờ có đường dẫn tới trang xử lý.</p>
        </div>
        <Button variant="ghost" className="btn--sm inline-flex items-center gap-1.5" loading={q.isFetching} onClick={() => q.refetch()}>
          <RefreshCw size={14} /> Chạy lại
        </Button>
      </div>
      {q.isPending ? (
        <p className="mt-4 rounded-lg bg-white p-8 text-sm text-ink-soft">Đang đối soát…</p>
      ) : q.isError || !r ? (
        <p className="mt-4 rounded-lg bg-white p-8 text-sm text-error">Không chạy được đối soát. Thử lại sau.</p>
      ) : (
        <>
          <div
            className={clsx(
              'mt-4 rounded-lg p-4 text-sm font-semibold',
              r.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800',
            )}
          >
            {r.ok ? 'Số liệu khớp.' : `Có ${r.problems} chỗ lệch cần điều tra.`}
            {r.todos > 0 && <span className="font-normal"> {r.todos} khoản hoàn tiền đang chờ xử lý.</span>}
            <span className="ml-2 font-normal text-ink-soft">Lúc {formatDateTime(r.generatedAt)}</span>
          </div>
          <div className="mt-4 space-y-3">
            {r.checks.map((c) => (
              <CheckCard key={c.key} c={c} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
