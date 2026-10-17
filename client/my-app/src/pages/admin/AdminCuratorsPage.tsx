import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Ban, Check, ExternalLink, X } from 'lucide-react';
import {
  CURATOR_STATUS_CLASS,
  CURATOR_STATUS_LABEL,
  useAdminCuratorActions,
  useAdminCurators,
  type AdminCurator,
} from '../../api/curator';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { formatDateTime, formatVND } from '../../lib/format';

const FILTERS = [
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
  { value: 'SUSPENDED', label: 'Tạm khoá' },
  { value: '', label: 'Tất cả' },
];

function ReasonDialog({ item, action, onClose }: { item: AdminCurator; action: 'reject' | 'suspend'; onClose: () => void }) {
  const actions = useAdminCuratorActions();
  const [reason, setReason] = useState('');
  const m = action === 'reject' ? actions.reject : actions.suspend;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    m.mutate({ id: item.id, reason: reason.trim() }, { onSuccess: onClose });
  };
  return (
    <Dialog open title={action === 'reject' ? 'Từ chối hồ sơ curator' : 'Tạm khoá curator'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <p className="text-sm text-ink-soft"><strong className="text-ink">{item.displayName}</strong> · {item.user.email}</p>
        <label className="field-label" htmlFor="curator-reason">Lý do (gửi cho người dùng)</label>
        <textarea id="curator-reason" className="input min-h-20 resize-y" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="btn--sm" onClick={onClose}>Huỷ</Button>
          <Button type="submit" className="btn--sm" disabled={reason.trim().length < 3 || m.isPending}>Xác nhận</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Admin: duyệt / từ chối / tạm khoá hồ sơ curator */
export function AdminCuratorsPage() {
  const [filter, setFilter] = useState('PENDING');
  const { data = [], isLoading } = useAdminCurators(filter);
  const { approve } = useAdminCuratorActions();
  const [dialog, setDialog] = useState<{ item: AdminCurator; action: 'reject' | 'suspend' } | null>(null);

  return (
    <div>
      <h1 className="page-title">Curator</h1>
      <p className="mt-1 text-sm text-ink-soft">Duyệt hồ sơ người tuyển chọn sản phẩm. Chỉ curator đã duyệt mới lập được tủ hàng và được ghi nhận đơn.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={clsx(
              'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filter === f.value ? 'border-accent bg-accent text-white' : 'border-line-strong bg-white text-ink-soft hover:text-ink',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {isLoading ? (
          <p className="rounded-lg bg-white p-10 text-sm text-ink-soft shadow-[var(--shadow-card)]">Đang tải…</p>
        ) : data.length === 0 ? (
          <div className="rounded-lg bg-white px-6 py-16 text-center shadow-[var(--shadow-card)]">
            <p className="text-base font-bold text-ink">Không có hồ sơ nào</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.map((c) => (
              <li key={c.id} className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-ink">{c.displayName}</p>
                      <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-semibold', CURATOR_STATUS_CLASS[c.status])}>{CURATOR_STATUS_LABEL[c.status]}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-ink-soft">{c.user.name} · {c.user.email} · gửi {formatDateTime(c.createdAt)}</p>
                    <p className="mt-1 text-sm text-ink">
                      {c.niche && <span><strong>Lĩnh vực:</strong> {c.niche} · </span>}
                      {c.socialChannel && <span><strong>Kênh:</strong> {c.socialChannel}</span>}
                    </p>
                    {c.bio && <p className="mt-1 text-sm text-ink-soft">{c.bio}</p>}
                    {c.rejectReason && c.status !== 'APPROVED' && <p className="mt-1 text-xs text-red-700">Lý do: {c.rejectReason}</p>}
                    <p className="tnum mt-2 text-xs text-ink-soft">
                      {c.itemCount} sản phẩm · {c.clickCount} lượt bấm · {c.orders} đơn · GMV {formatVND(c.gmv)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {c.status === 'APPROVED' && (
                      <Link to={`/curators/${c.id}`} target="_blank" className="btn btn--ghost btn--sm inline-flex items-center gap-1"><ExternalLink size={14} />Tủ hàng</Link>
                    )}
                    {c.status !== 'APPROVED' && (
                      <Button className="btn--sm inline-flex items-center gap-1" disabled={approve.isPending} onClick={() => approve.mutate(c.id)}><Check size={14} />Duyệt</Button>
                    )}
                    {c.status === 'PENDING' && (
                      <Button variant="ghost" className="btn--sm inline-flex items-center gap-1" onClick={() => setDialog({ item: c, action: 'reject' })}><X size={14} />Từ chối</Button>
                    )}
                    {c.status === 'APPROVED' && (
                      <Button variant="ghost" className="btn--sm inline-flex items-center gap-1" onClick={() => setDialog({ item: c, action: 'suspend' })}><Ban size={14} />Tạm khoá</Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {dialog && <ReasonDialog item={dialog.item} action={dialog.action} onClose={() => setDialog(null)} />}
    </div>
  );
}
