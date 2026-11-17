import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../../auth/lib/AuthContext';
import { formatDateTime, formatVND } from '../../../shared/lib/format';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';

export interface RefundRow {
  id: number;
  amount: number;
  method: string;
  status: string;
  reference: string | null;
  paidAt: string | null;
}

const METHOD_LABEL: Record<string, string> = { COD_TRANSFER: 'shop chuyển khoản', VNPAY: 'sàn hoàn qua VNPAY' };

/**
 * Trạng thái từng khoản hoàn của một yêu cầu trả hàng. `canMark` = người đang xem là bên phải chuyển tiền
 * (shop với COD, sàn với VNPAY) thì hiện nút "Đã chuyển tiền hoàn".
 */
export function RefundStatus({
  refunds,
  canMark,
  onMark,
  onDone,
}: {
  refunds: RefundRow[];
  canMark?: (r: RefundRow) => boolean;
  onMark?: (refundId: number, body: { reference: string; note?: string }) => Promise<unknown>;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState<RefundRow | null>(null);
  if (!refunds.length) return null;
  return (
    <div className="mt-2 space-y-1 text-xs">
      {refunds.map((r) =>
        r.status === 'PENDING' ? (
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-amber-700">
            <span>
              Khoản hoàn {formatVND(r.amount)} đang chờ chuyển ({METHOD_LABEL[r.method] ?? r.method}).
            </span>
            {canMark?.(r) && onMark && (
              <Button className="btn--sm" onClick={() => setOpen(r)}>
                Đã chuyển tiền hoàn
              </Button>
            )}
          </div>
        ) : (
          <p key={r.id} className="text-emerald-700">
            Đã chuyển {formatVND(r.amount)} ({METHOD_LABEL[r.method] ?? r.method}){r.reference ? ` · mã giao dịch ${r.reference}` : ''}
            {r.paidAt ? ` · ${formatDateTime(r.paidAt)}` : ''}
          </p>
        ),
      )}
      {open && onMark && <MarkPaidDialog refund={open} submit={(body) => onMark(open.id, body)} onClose={() => setOpen(null)} onDone={onDone} />}
    </div>
  );
}

function MarkPaidDialog({
  refund,
  submit,
  onClose,
  onDone,
}: {
  refund: RefundRow;
  submit: (body: { reference: string; note?: string }) => Promise<unknown>;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: () => submit({ reference: reference.trim(), ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      toast.success('Đã ghi nhận chuyển tiền hoàn');
      onDone?.();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const ok = reference.trim().length >= 3;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (ok) m.mutate();
  };
  return (
    <Dialog open onClose={() => !m.isPending && onClose()} title="Xác nhận đã chuyển tiền hoàn">
      <form onSubmit={onSubmit} className="space-y-3 text-sm">
        <p className="text-ink">
          Khoản hoàn <b>{formatVND(refund.amount)}</b>. Chỉ xác nhận sau khi tiền đã thực sự chuyển; người mua sẽ nhận thông báo kèm mã giao dịch.
        </p>
        <label className="block">
          <span className="text-xs font-semibold text-ink-soft">Mã giao dịch chuyển khoản / mã hoàn của cổng</span>
          <input className="input mt-1 w-full" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-ink-soft">Ghi chú (không bắt buộc)</span>
          <input className="input mt-1 w-full" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="flex justify-end">
          <Button type="submit" className="btn--sm" disabled={!ok} loading={m.isPending}>
            Xác nhận
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
