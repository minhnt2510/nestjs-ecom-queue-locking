import { useState } from 'react';
import { keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { RotateCcw } from 'lucide-react';
import { errorMessage } from '../../auth/lib/AuthContext';
import { jobsControllerRetry, useJobsControllerList, useJobsControllerSummary } from '../../../api/hooks';
import type { JobsControllerListStatus } from '../../../api/hooks';
import { Pagination } from '../../../shared/components/Pagination';
import { formatDateTime } from '../../../shared/lib/format';

const STATUS_LABEL: Record<JobsControllerListStatus, string> = {
  QUEUED: 'Chờ chạy',
  RUNNING: 'Đang chạy',
  SUCCEEDED: 'Xong',
  DEAD: 'Hỏng',
};
const STATUS_CLASS: Record<JobsControllerListStatus, string> = {
  QUEUED: 'badge--pending',
  RUNNING: 'badge--pending',
  SUCCEEDED: 'badge--active',
  DEAD: 'badge--blocked',
};

/** Màn "Công việc nền" (GĐ1.4): hàng đợi job trên PostgreSQL, outbox sự kiện, đối chiếu sổ kho. */
export function AdminJobsPage() {
  const client = useQueryClient();
  const [status, setStatus] = useState<JobsControllerListStatus | ''>('DEAD');
  const [page, setPage] = useState(1);
  const summary = useJobsControllerSummary({ query: { select: (r) => r.data, refetchInterval: 10_000 } });
  const list = useJobsControllerList(
    { ...(status ? { status } : {}), page, limit: 20 },
    { query: { select: (r) => r.data, placeholderData: keepPreviousData } },
  );
  const retry = useMutation({
    mutationFn: (id: number) => jobsControllerRetry(id),
    onSuccess: ({ data }) => {
      toast[data.retried ? 'success' : 'error'](data.retried ? 'Đã đưa job về hàng đợi' : 'Job không còn ở trạng thái Hỏng');
      client.invalidateQueries({ queryKey: ['/manage/admin/jobs'] });
      client.invalidateQueries({ queryKey: ['/manage/admin/jobs/summary'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const counts = (summary.data?.jobs ?? []).reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] ?? 0) + row.count;
    return acc;
  }, {});
  const items = list.data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 20));

  return (
    <div>
      <h1 className="page-title">Công việc nền</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Hàng đợi job trên PostgreSQL (lấy việc bằng FOR UPDATE SKIP LOCKED), outbox sự kiện và đối chiếu sổ kho.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(['QUEUED', 'RUNNING', 'SUCCEEDED', 'DEAD'] as const).map((s) => (
          <div key={s} className="rounded-lg border border-line bg-paper-emit p-3">
            <p className="text-xs text-ink-soft">Job {STATUS_LABEL[s].toLowerCase()}</p>
            <p className={clsx('tnum mt-1 text-xl font-bold', s === 'DEAD' && (counts.DEAD ?? 0) > 0 ? 'text-error' : 'text-ink')}>
              {counts[s] ?? 0}
            </p>
          </div>
        ))}
        <div className="rounded-lg border border-line bg-paper-emit p-3">
          <p className="text-xs text-ink-soft">Sự kiện chờ phát / lỗi</p>
          <p className="tnum mt-1 text-xl font-bold text-ink">
            {summary.data?.events.pending ?? 0} / {summary.data?.events.failed ?? 0}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-paper-emit p-3">
          <p className="text-xs text-ink-soft">SKU lệch sổ kho</p>
          <p className={clsx('tnum mt-1 text-xl font-bold', (summary.data?.inventoryMismatches ?? 0) > 0 ? 'text-error' : 'text-ink')}>
            {summary.data?.inventoryMismatches ?? 0}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(['', 'DEAD', 'QUEUED', 'RUNNING', 'SUCCEEDED'] as const).map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={clsx('btn btn--sm', status === s ? 'btn--primary' : 'btn--ghost')}
          >
            <span className="btn-label">{s ? STATUS_LABEL[s] : 'Tất cả'}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="tbl min-w-[52rem]">
          <thead>
            <tr>
              <th>#</th>
              <th>Loại</th>
              <th>Trạng thái</th>
              <th>Lần thử</th>
              <th>Chạy lúc</th>
              <th>Lỗi gần nhất</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((job) => (
              <tr key={job.id}>
                <td className="tnum">{job.id}</td>
                <td className="font-mono text-xs">{job.type}</td>
                <td><span className={`badge ${STATUS_CLASS[job.status]}`}>{STATUS_LABEL[job.status]}</span></td>
                <td className="tnum">{job.attempts}/{job.maxAttempts}</td>
                <td className="text-xs">{formatDateTime(job.runAt)}</td>
                <td className="max-w-xs truncate text-xs text-error" title={job.lastError ?? ''}>{job.lastError ?? '—'}</td>
                <td>
                  {job.status === 'DEAD' && (
                    <button type="button" className="btn btn--ghost btn--sm" disabled={retry.isPending} onClick={() => retry.mutate(job.id)}>
                      <RotateCcw size={13} /> <span className="btn-label">Chạy lại</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.isPending && items.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">Không có job.</p>}
      </div>
      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPage={setPage} />}
    </div>
  );
}
