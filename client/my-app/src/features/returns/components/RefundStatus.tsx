import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { formatDateTime, formatVND } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { tr } from '@/lib/i18n';

export interface RefundRow {
  id: number;
  amount: number;
  method: string;
  status: string;
  reference: string | null;
  paidAt: string | null;
}

const METHOD_LABEL: Record<string, string> = {
  COD_TRANSFER: tr('returns.shop_chuyen_khoan'),
  VNPAY: tr('returns.san_hoan_qua_vnpay'),
  VIETQR: tr('returns.shop_chuyen_khoan'),
};

/**
 * Trạng thái từng khoản hoàn của một yêu cầu trả hàng. `canMark` = người đang xem là bên phải chuyển tiền
 * (luôn là sàn, cho mọi phương thức thanh toán) thì hiện nút "Đã chuyển tiền hoàn".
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
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-gold-strong">
            <span>
              {tr('returns.khoan_hoan')} {formatVND(r.amount)} {tr('returns.dang_cho_chuyen')}{METHOD_LABEL[r.method] ?? r.method}).
            </span>
            {canMark?.(r) && onMark && (
              <Button className="btn--sm" onClick={() => setOpen(r)}>
                {tr('returns.da_chuyen_tien_hoan')}
              </Button>
            )}
          </div>
        ) : (
          <p key={r.id} className="text-success">
            {tr('returns.da_chuyen')} {formatVND(r.amount)} ({METHOD_LABEL[r.method] ?? r.method}){r.reference ? tr('returns.ma_giao_dich', { reference: r.reference }) : ''}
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
      toast.success(tr('returns.da_ghi_nhan_chuyen_tien_hoan'));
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
    <Dialog open onClose={() => !m.isPending && onClose()} title={tr('returns.xac_nhan_da_chuyen_tien_hoan')}>
      <form onSubmit={onSubmit} className="space-y-3 text-sm">
        <p className="text-ink">
          {tr('returns.khoan_hoan')} <b>{formatVND(refund.amount)}</b>{tr('returns.chi_xac_nhan_sau_khi_tien')}
        </p>
        <label className="block">
          <span className="text-xs font-semibold text-ink-soft">{tr('returns.ma_giao_dich_chuyen_khoan_ma')}</span>
          <input className="input mt-1 w-full" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-ink-soft">{tr('returns.ghi_chu_khong_bat_buoc')}</span>
          <input className="input mt-1 w-full" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="flex justify-end">
          <Button type="submit" className="btn--sm" disabled={!ok} loading={m.isPending}>
            {tr('returns.xac_nhan')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
