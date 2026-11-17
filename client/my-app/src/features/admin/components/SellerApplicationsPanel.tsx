import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { AlertTriangle, Check, X } from 'lucide-react';
import {
  getSellerApplicationControllerListQueryKey,
  sellerApplicationControllerApprove,
  sellerApplicationControllerReject,
  useSellerApplicationControllerList,
} from '../../../api/hooks';
import type { SellerApplicationControllerList200DataItem, SellerApplicationControllerListStatus } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { formatDateTime } from '../../../shared/lib/format';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';

type App = SellerApplicationControllerList200DataItem;

const TABS: Array<[SellerApplicationControllerListStatus, string]> = [
  ['PENDING', 'Chờ duyệt'],
  ['APPROVED', 'Đã duyệt'],
  ['REJECTED', 'Từ chối'],
];

/** UC28: sàn xem hồ sơ đăng ký mở shop và duyệt / từ chối (kèm lý do). */
export function SellerApplicationsPanel() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<SellerApplicationControllerListStatus>('PENDING');
  const [rejectFor, setRejectFor] = useState<App | null>(null);
  const list = useSellerApplicationControllerList({ status }, { query: { select: (r) => r.data } });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: getSellerApplicationControllerListQueryKey() });
    qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0] ?? '').startsWith('/manage/seller-applications') });
    qc.invalidateQueries({ queryKey: ['/users'] });
  };

  const approve = useMutation({
    mutationFn: (id: number) => sellerApplicationControllerApprove(id, {}),
    onSuccess: () => {
      toast.success('Đã duyệt hồ sơ, tài khoản shop đã được kích hoạt');
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const counts = list.data?.counts;
  const rows = list.data?.data ?? [];

  return (
    <section className="rounded-xl bg-white shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 pt-3">
        <h2 className="pb-3 text-base font-semibold text-ink">Hồ sơ đăng ký mở shop</h2>
        <div className="flex">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setStatus(k)}
              className={clsx('px-3 py-2 text-sm font-medium', status === k ? 'border-b-2 border-accent text-accent' : 'text-ink-soft hover:text-ink')}
            >
              {label}
              {counts && <span className="ml-1 tnum text-xs">({counts[k]})</span>}
            </button>
          ))}
        </div>
      </div>

      {list.isPending ? (
        <p className="p-6 text-center text-sm text-ink-soft">Đang tải...</p>
      ) : rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-ink-soft">Không có hồ sơ nào.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-ink">
                  {a.shopName ?? '(chưa đặt tên shop)'} <span className="font-normal text-ink-soft">· #{a.id}</span>
                </p>
                <p className="mt-0.5 text-ink-soft">
                  {a.name} · {a.email} · {a.phoneNumber}
                </p>
                <p className="mt-0.5 text-ink-soft">
                  CCCD: {a.citizenIdMasked ?? '—'} · Địa chỉ: {a.address ?? '—'}
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Gửi lúc {a.appliedAt ? formatDateTime(a.appliedAt) : '—'}
                  {a.reviewedAt && ` · xử lý lúc ${formatDateTime(a.reviewedAt)}`}
                </p>
                {a.duplicatePhone && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                    <AlertTriangle size={12} aria-hidden /> Số điện thoại đã dùng cho tài khoản khác
                  </p>
                )}
                {a.note && <p className="mt-1 text-xs text-ink">{a.status === 'REJECTED' ? 'Lý do từ chối' : 'Ghi chú'}: {a.note}</p>}
              </div>
              {a.status === 'PENDING' && (
                <div className="flex gap-2">
                  <Button className="btn--sm" loading={approve.isPending && approve.variables === a.id} onClick={() => approve.mutate(a.id)}>
                    <Check size={14} /> Duyệt
                  </Button>
                  <Button variant="ghost" className="btn--sm text-error" onClick={() => setRejectFor(a)}>
                    <X size={14} /> Từ chối
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {rejectFor && <RejectDialog app={rejectFor} onClose={() => setRejectFor(null)} onDone={refresh} />}
    </section>
  );
}

function RejectDialog({ app, onClose, onDone }: { app: App; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const m = useMutation({
    mutationFn: () => sellerApplicationControllerReject(app.id, { reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Đã từ chối hồ sơ');
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={() => !m.isPending && onClose()} title={`Từ chối hồ sơ "${app.shopName ?? app.email}"`}>
      <div className="space-y-3 text-sm">
        <p className="text-ink-soft">Lý do sẽ được gửi qua email và hiện khi người đăng ký đăng nhập.</p>
        <textarea className="input w-full" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end">
          <Button className="btn--sm" disabled={reason.trim().length < 5} loading={m.isPending} onClick={() => m.mutate()}>
            Từ chối
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
