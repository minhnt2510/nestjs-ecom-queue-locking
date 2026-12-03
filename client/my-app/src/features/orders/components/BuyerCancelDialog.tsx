import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { toast } from 'sonner';
import { buyerOrderControllerCancel, type BuyerOrderControllerCancelBody } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { tr } from '@/lib/i18n';

type ReasonCode = BuyerOrderControllerCancelBody['reasonCode'];

/** Cùng danh sách mã với server (shared/orders/cancel-reasons.ts) */
export const BUYER_CANCEL_REASONS: Array<{ code: ReasonCode; label: string }> = [
  { code: 'CHANGE_ADDRESS', label: tr('orders.muon_thay_doi_dia_chi_thong') },
  { code: 'CHANGE_ITEMS', label: tr('orders.muon_thay_doi_san_pham_phan') },
  { code: 'CHANGE_PAYMENT', label: tr('orders.muon_doi_phuong_thuc_thanh_toan') },
  { code: 'ADD_VOUCHER', label: tr('orders.muon_ap_hoac_doi_ma_giam') },
  { code: 'DUPLICATE_ORDER', label: tr('orders.dat_trung_don') },
  { code: 'FOUND_CHEAPER', label: tr('orders.tim_thay_noi_khac_gia_tot') },
  { code: 'SLOW_SHOP', label: tr('orders.shop_xac_nhan_chuan_bi_hang') },
  { code: 'NO_LONGER_NEEDED', label: tr('orders.khong_con_nhu_cau_mua') },
  { code: 'OTHER', label: tr('orders.ly_do_khac') },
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
      toast.success(tr('orders.da_huy_don_hang_va_bao'));
      onDone?.();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open title={tr('orders.huy_don_hang', { orderId: orderId })} onClose={() => !m.isPending && onClose()}>
      <div className="mt-3 space-y-3 text-sm">
        <p className="text-ink-soft">{tr('orders.vui_long_chon_ly_do_huy')}</p>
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
            <span className="mb-1 block font-medium text-ink">{tr('orders.ghi_chu')} {needNote ? <span className="text-error">{tr('orders.bat_buoc')}</span> : tr('orders.tuy_chon')}</span>
            <textarea className="input w-full" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={needNote ? tr('orders.ghi_ro_ly_do_cua_ban') : tr('orders.them_chi_tiet_cho_shop_neu')} />
          </label>
        )}
        <p className="text-xs text-ink-soft">
          {tr('orders.ton_kho_se_duoc_hoan_lai')}{paidOnline ? tr('orders.so_tien_da_thanh_toan_se') : ''}.
        </p>
        <div className="flex gap-3 pt-1">
          <Button variant="ghost" wide onClick={onClose} disabled={m.isPending}>{tr('orders.khong_giu_don')}</Button>
          <Button wide loading={m.isPending} disabled={!reason || (needNote && note.trim().length < 5)} onClick={() => m.mutate()}>{tr('orders.xac_nhan_huy')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
