import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import {
  buyerReturnsControllerCancel,
  buyerReturnsControllerCreate,
  buyerReturnsControllerDispute,
  buyerReturnsControllerEligibility,
  buyerReturnsControllerMine,
  buyerReturnsControllerShipped,
} from '../../api/hooks';
import type { BuyerReturnsControllerCreateBody } from '../../api/hooks';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { formatVND } from '../../lib/format';
import { RETURN_REASON, RETURN_STATUS } from './returnLabels';

type Reason = BuyerReturnsControllerCreateBody['reason'];

/** GĐ8.2: người mua trả một phần đơn đã giao (chọn dòng + số lượng) và theo dõi yêu cầu. */
export function BuyerReturnPanel({ orderId }: { orderId: number }) {
  const queryClient = useQueryClient();
  const eligibility = useQuery({
    queryKey: ['/returns/orders', orderId, 'eligibility'],
    queryFn: () => buyerReturnsControllerEligibility(orderId).then((r) => r.data),
  });
  const mine = useQuery({ queryKey: ['/returns'], queryFn: () => buyerReturnsControllerMine().then((r) => r.data) });
  const requests = (mine.data ?? []).filter((r) => r.orderId === orderId);
  const [open, setOpen] = useState(false);
  const [disputeFor, setDisputeFor] = useState<number | null>(null);
  const [disputeNote, setDisputeNote] = useState('');

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['/returns'] });
    void queryClient.invalidateQueries({ queryKey: ['/returns/orders', orderId, 'eligibility'] });
  };
  const act = useMutation({
    mutationFn: ({ id, kind }: { id: number; kind: 'cancel' | 'shipped' | 'dispute' }) =>
      kind === 'cancel' ? buyerReturnsControllerCancel(id) : kind === 'shipped' ? buyerReturnsControllerShipped(id) : buyerReturnsControllerDispute(id, { note: disputeNote }),
    onSuccess: () => {
      toast.success('Đã cập nhật yêu cầu trả hàng');
      setDisputeFor(null);
      setDisputeNote('');
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const e = eligibility.data;
  if (!e || (!e.canRequest && !requests.length)) return null;

  return (
    <section className="rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-ink">Trả hàng / hoàn tiền</h2>
          {e.deadlineAt && <p className="text-xs text-ink-soft">Được yêu cầu trả trong 7 ngày kể từ khi nhận, đến {new Date(e.deadlineAt).toLocaleString('vi-VN')}.</p>}
        </div>
        {e.canRequest && (
          <Button className="btn--sm" onClick={() => setOpen(true)}>
            Yêu cầu trả hàng
          </Button>
        )}
      </div>

      {requests.length > 0 && (
        <ul className="mt-4 space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="rounded-lg border border-paper-emit p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-ink">
                  Yêu cầu #{r.id} · {RETURN_REASON[r.reason]}
                </span>
                <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', RETURN_STATUS[r.status].cls)}>{RETURN_STATUS[r.status].text}</span>
              </div>
              <div className="mt-1 text-xs text-ink-soft">
                {r.items.length} dòng · hoàn {formatVND(r.refundAmount)}
                {r.returnTrackingCode && ` · mã gửi trả ${r.returnTrackingCode}`}
              </div>
              {r.sellerNote && <div className="mt-1 text-xs text-ink">Shop: {r.sellerNote}</div>}
              {r.resolution && <div className="mt-1 text-xs text-ink">Sàn kết luận: {r.resolution}</div>}
              {r.refunds.some((refund) => refund.status === 'PENDING') && (
                <p className="mt-1 text-xs text-amber-700">Khoản hoàn đang chờ chuyển cho bạn.</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {r.status === 'APPROVED' && (
                  <Button className="btn--sm" loading={act.isPending} onClick={() => act.mutate({ id: r.id, kind: 'shipped' })}>
                    Đã gửi hàng về shop
                  </Button>
                )}
                {(r.status === 'REQUESTED' || r.status === 'APPROVED') && (
                  <Button variant="ghost" className="btn--sm text-error" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, kind: 'cancel' })}>
                    Hủy yêu cầu
                  </Button>
                )}
                {r.status === 'REJECTED' && !r.resolution && (
                  <Button variant="ghost" className="btn--sm" onClick={() => setDisputeFor(r.id)}>
                    Khiếu nại lên sàn
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && <CreateReturnDialog orderId={orderId} lines={e.lines} onClose={() => setOpen(false)} onDone={refresh} />}

      {disputeFor && (
        <Dialog open onClose={() => setDisputeFor(null)} title="Khiếu nại lên sàn">
          <div className="space-y-3 text-sm">
            <p className="text-ink-soft">Mô tả vì sao bạn không đồng ý với quyết định của shop (tối thiểu 10 ký tự). Sàn sẽ xem xét và trả lời.</p>
            <textarea className="input w-full" rows={4} maxLength={1000} value={disputeNote} onChange={(ev) => setDisputeNote(ev.target.value)} />
            <div className="flex justify-end">
              <Button className="btn--sm" disabled={disputeNote.trim().length < 10} loading={act.isPending} onClick={() => act.mutate({ id: disputeFor, kind: 'dispute' })}>
                Gửi khiếu nại
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function CreateReturnDialog({
  orderId,
  lines,
  onClose,
  onDone,
}: {
  orderId: number;
  lines: Array<{ snapshotId: number; productName: string; skuValue: string; price: number; quantity: number; returnable: number }>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<Reason>('DAMAGED');
  const [note, setNote] = useState('');
  const items = Object.entries(qty)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ snapshotId: Number(id), quantity: q }));
  const total = items.reduce((s, i) => s + (lines.find((l) => l.snapshotId === i.snapshotId)?.price ?? 0) * i.quantity, 0);
  const create = useMutation({
    mutationFn: () => buyerReturnsControllerCreate({ orderId, items, reason, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      toast.success('Đã gửi yêu cầu trả hàng');
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={() => !create.isPending && onClose()} title="Yêu cầu trả hàng">
      <div className="space-y-4 text-sm">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-soft">
            <tr>
              <th className="py-1 font-medium">Sản phẩm</th>
              <th className="py-1 text-right font-medium">Đơn giá</th>
              <th className="py-1 text-right font-medium">Số lượng trả</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper-emit">
            {lines.map((l) => (
              <tr key={l.snapshotId}>
                <td className="py-2">
                  <div className="text-ink">{l.productName}</div>
                  <div className="text-xs text-ink-soft">
                    {l.skuValue} · đã mua {l.quantity}
                    {l.returnable < l.quantity && `, còn trả được ${l.returnable}`}
                  </div>
                </td>
                <td className="py-2 text-right text-ink">{formatVND(l.price)}</td>
                <td className="py-2 text-right">
                  <input
                    type="number"
                    min={0}
                    max={l.returnable}
                    disabled={!l.returnable}
                    className="input w-20 text-right"
                    value={qty[l.snapshotId] ?? 0}
                    onChange={(ev) => setQty((x) => ({ ...x, [l.snapshotId]: Math.max(0, Math.min(l.returnable, Number(ev.target.value) || 0)) }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <label className="block">
          <span className="mb-1 block font-medium text-ink">Lý do</span>
          <select className="input w-full" value={reason} onChange={(ev) => setReason(ev.target.value as Reason)}>
            {Object.entries(RETURN_REASON).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium text-ink">Mô tả {reason === 'OTHER' ? '(bắt buộc)' : '(tùy chọn)'}</span>
          <textarea className="input w-full" rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} />
        </label>
        <div className="flex items-center justify-between">
          <span className="text-ink-soft">
            Dự kiến hoàn: <b className="text-ink">{formatVND(Math.round(total))}</b> (không gồm phí ship)
          </span>
          <Button className="btn--sm" disabled={!items.length || (reason === 'OTHER' && !note.trim())} loading={create.isPending} onClick={() => create.mutate()}>
            Gửi yêu cầu
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
