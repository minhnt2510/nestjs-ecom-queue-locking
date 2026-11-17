import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { toast } from 'sonner';
import { buyerOrderControllerCancel, type BuyerOrderControllerCancelBody } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';

type ReasonCode = BuyerOrderControllerCancelBody['reasonCode'];

/** Cùng danh sách mã với server (shared/orders/cancel-reasons.ts) */
export const BUYER_CANCEL_REASONS: Array<{ code: ReasonCode; label: string }> = [
  { code: 'CHANGE_ADDRESS', label: 'Muốn thay đổi địa chỉ / thông tin nhận hàng' },
  { code: 'CHANGE_ITEMS', label: 'Muốn thay đổi sản phẩm (phân loại, số lượng…)' },
  { code: 'CHANGE_PAYMENT', label: 'Muốn đổi phương thức thanh toán' },
  { code: 'ADD_VOUCHER', label: 'Muốn áp hoặc đổi mã giảm giá' },
  { code: 'DUPLICATE_ORDER', label: 'Đặt trùng đơn' },
  { code: 'FOUND_CHEAPER', label: 'Tìm thấy nơi khác giá tốt hơn' },
  { code: 'SLOW_SHOP', label: 'Shop xác nhận / chuẩn bị hàng quá lâu' },
  { code: 'NO_LONGER_NEEDED', label: 'Không còn nhu cầu mua' },
  { code: 'OTHER', label: 'Lý do khác' },
];

/** Người mua hủy đơn: bắt buộc chọn lý do; lý do được lưu vào lịch sử đơn và gửi thông báo cho shop. */
export function BuyerCancelDialog({ orderId, paidOnline, onClose, onDone }: { orderId: number; paidOnline?: boolean; onClose: () => void; onDone?: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState<ReasonCode | null>(null);
  const [note, setNote] = useState('');
  const needNote = reason === 'OTHER';
  const m = useMutation({
    mutationFn: () => buyerOrderControllerCancel(orderId, { reasonCode: reason!, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/buyer/orders'] });
      toast.success('Đã hủy đơn hàng và báo cho shop');
      onDone?.();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open title={`Hủy đơn hàng #${orderId}`} onClose={() => !m.isPending && onClose()}>
      <div className="mt-3 space-y-3 text-sm">
        <p className="text-ink-soft">Vui lòng chọn lý do hủy. Lý do sẽ được gửi cho shop để cải thiện dịch vụ.</p>
        <div className="flex flex-col gap-1.5" role="radiogroup">
          {BUYER_CANCEL_REASONS.map((r) => (
            <label
              key={r.code}
              className={clsx(
                'flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 transition-colors',
                reason === r.code ? 'border-accent bg-accent/5 text-ink' : 'border-line hover:border-line-strong text-ink',
              )}
            >
              <input type="radio" name="cancel-reason" className="accent-[var(--accent)]" checked={reason === r.code} onChange={() => setReason(r.code)} />
              {r.label}
            </label>
          ))}
        </div>
        {reason && (
          <label className="block">
            <span className="mb-1 block font-medium text-ink">Ghi chú {needNote ? <span className="text-error">(bắt buộc)</span> : '(tùy chọn)'}</span>
            <textarea className="input w-full" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={needNote ? 'Ghi rõ lý do của bạn' : 'Thêm chi tiết cho shop (nếu có)'} />
          </label>
        )}
        <p className="text-xs text-ink-soft">
          Tồn kho sẽ được hoàn lại cho shop{paidOnline ? '; số tiền đã thanh toán sẽ được hoàn theo quy trình hoàn tiền của sàn' : ''}.
        </p>
        <div className="flex gap-3 pt-1">
          <Button variant="ghost" wide onClick={onClose} disabled={m.isPending}>Không, giữ đơn</Button>
          <Button wide loading={m.isPending} disabled={!reason || (needNote && note.trim().length < 5)} onClick={() => m.mutate()}>Xác nhận hủy</Button>
        </div>
      </div>
    </Dialog>
  );
}
