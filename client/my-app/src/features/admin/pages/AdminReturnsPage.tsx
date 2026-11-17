import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { toast } from 'sonner';
import { Bot, Check, X } from 'lucide-react';
import { manageReturnsControllerDetail, manageReturnsControllerList, manageReturnsControllerMarkRefundPaid, manageReturnsControllerResolve } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { isNoGoodsReason, RETURN_REASON, RETURN_STATUS } from '../../returns/lib/returnLabels';
import { EvidenceGallery } from '../../returns/components/EvidenceGallery';
import { RefundStatus, type RefundRow } from '../../returns/components/RefundStatus';
import { formatDateTime, formatVND } from '../../../shared/lib/format';

interface ReturnItemRow { id: number; productName: string; skuValue: string; quantity: number; refund: number; image: string | null }
interface ReturnRow {
  id: number; orderId: number; buyerId: number; shopId: number; status: string; reason: string; note: string | null; images: string[];
  refundAmount: number; sellerNote: string | null; disputeNote: string | null; resolution: string | null; createdAt: string; updatedAt: string;
  disputedBy?: 'BUYER' | 'SHOP' | null; disputedFrom?: string | null; shopDisputeNote?: string | null; shopDisputeImages?: string[];
  items: ReturnItemRow[];
  refunds: RefundRow[];
}

const FILTERS = [
  { value: 'DISPUTED', label: 'Cần phân xử' },
  { value: 'REQUESTED', label: 'Chờ shop' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
  { value: 'REFUND_PENDING', label: 'Chờ sàn hoàn VNPAY' },
  { value: 'REFUNDED', label: 'Đã xử lý' },
  { value: '', label: 'Tất cả' },
];

export function ResolveDialog({
  item,
  decision,
  onClose,
}: {
  item: Pick<ReturnRow, 'id' | 'orderId' | 'refundAmount' | 'reason'> & { disputedBy?: string | null; disputedFrom?: string | null };
  decision: 'APPROVE_RETURN' | 'REJECT';
  onClose: () => void;
}) {
  const qc = useQueryClient();
  // UC25: shop khiếu nại thì "từ chối trả" nghĩa là chấp nhận khiếu nại của shop
  const byShop = item.disputedBy === 'SHOP';
  const title =
    decision === 'APPROVE_RETURN'
      ? byShop ? 'Không chấp nhận khiếu nại của shop' : 'Chấp nhận cho trả hàng'
      : byShop ? 'Chấp nhận khiếu nại của shop' : 'Giữ quyết định từ chối';
  const approveHint = byShop && item.disputedFrom === 'SHIPPING_BACK'
    ? ' — yêu cầu quay lại bước shop nhận hàng; shop xác nhận để hoàn tiền cho người mua.'
    : isNoGoodsReason(item.reason)
      ? ' — người mua chưa nhận được hàng nên hoàn tiền ngay, không cần gửi trả.'
      : ' — người mua sẽ nhận mã vận đơn gửi hàng về shop.';
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: () => manageReturnsControllerResolve(item.id, { decision, note: note.trim() }),
    onSuccess: () => {
      toast.success(`Đã ghi kết luận: ${title.toLowerCase()}`);
      qc.invalidateQueries({ queryKey: ['/manage/returns'] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    m.mutate();
  };
  return (
    <Dialog open title={title} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <p className="text-sm text-ink-soft">
          Yêu cầu #{item.id} · đơn #{item.orderId} · hoàn {formatVND(item.refundAmount)}
          {decision === 'APPROVE_RETURN' ? approveHint : byShop ? ' — người mua không được hoàn tiền cho yêu cầu này.' : ''}
        </p>
        <label className="field-label" htmlFor="resolve-note">Kết luận của sàn (gửi cho người mua và shop)</label>
        <textarea id="resolve-note" className="input min-h-24 resize-y" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="btn--sm" onClick={onClose}>Huỷ</Button>
          <Button type="submit" className="btn--sm" disabled={note.trim().length < 5 || m.isPending}>Xác nhận</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Admin: phân xử khiếu nại trả hàng (người mua khiếu nại khi shop từ chối/quá hạn, hoặc shop khiếu nại — UC25) */
export function AdminReturnsPage() {
  const [status, setStatus] = useState('DISPUTED');
  const queryClient = useQueryClient();
  // "Chờ sàn hoàn VNPAY": yêu cầu đã xử lý trả hàng còn khoản hoàn VNPAY chưa chuyển
  const pendingVnpay = status === 'REFUND_PENDING';
  const { data = [], isLoading } = useQuery({
    queryKey: ['/manage/returns', status],
    queryFn: async () => {
      const apiStatus = pendingVnpay ? 'REFUNDED' : status;
      const rows = (await manageReturnsControllerList(apiStatus ? { status: apiStatus as never } : ({} as never))).data as unknown as ReturnRow[];
      return pendingVnpay ? rows.filter((r) => r.refunds.some((f) => (f.method === 'VNPAY' || f.method === 'VIETQR') && f.status === 'PENDING')) : rows;
    },
  });
  // ?focus=<id> (mở từ thông báo): chọn đúng bộ lọc trạng thái, cuộn tới và làm nổi yêu cầu
  const [params] = useSearchParams();
  const focusId = Number(params.get('focus')) || null;
  useEffect(() => {
    if (!focusId) return;
    manageReturnsControllerDetail(focusId)
      .then((res) => {
        const st = (res.data as unknown as { status: string }).status;
        setStatus(FILTERS.some((f) => f.value === st) ? st : '');
      })
      .catch(() => setStatus(''));
  }, [focusId]);
  useEffect(() => {
    if (focusId && data.some((r) => r.id === focusId)) {
      document.getElementById(`return-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusId, data]);
  const [dialog, setDialog] = useState<{ item: ReturnRow; decision: 'APPROVE_RETURN' | 'REJECT' } | null>(null);

  return (
    <div>
      <h1 className="page-title">Khiếu nại trả hàng</h1>
      <p className="mt-1 max-w-3xl text-sm text-ink-soft">
        Sàn phân xử khi người mua khiếu nại: shop từ chối yêu cầu trả hàng, hoặc shop không phản hồi trong 48 giờ (người mua tự bấm khiếu nại, hệ thống không tự chuyển lên).
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatus(f.value)}
            className={clsx('rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors', status === f.value ? 'border-accent bg-accent text-white' : 'border-line-strong bg-white text-ink-soft hover:text-ink')}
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
            <p className="text-base font-bold text-ink">Không có yêu cầu nào</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.map((r) => {
              const st = RETURN_STATUS[r.status] ?? { text: r.status, cls: '' };
              const bySystem = r.disputeNote?.startsWith('[Hệ thống]');
              return (
                <li key={r.id} id={`return-${r.id}`} className={clsx('rounded-lg bg-white p-4 shadow-[var(--shadow-card)]', r.id === focusId && 'ring-2 ring-accent')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/admin/returns/${r.id}`} className="text-base font-bold text-ink hover:text-accent hover:underline">Yêu cầu #{r.id}</Link>
                        <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-semibold', st.cls)}>{st.text}</span>
                        {r.status === 'DISPUTED' && r.disputedBy === 'SHOP' && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Shop khiếu nại</span>}
                        {bySystem && <span className="inline-flex items-center gap-1 rounded-full bg-paper-emit px-2 py-0.5 text-[11px] font-semibold text-ink-soft"><Bot size={12} />Hệ thống chuyển lên</span>}
                      </div>
                      <p className="mt-0.5 text-sm text-ink-soft">
                        Đơn #{r.orderId} · người mua #{r.buyerId} · shop #{r.shopId} · gửi {formatDateTime(r.createdAt)}
                      </p>
                      <p className="mt-2 text-sm text-ink"><strong>Lý do:</strong> {RETURN_REASON[r.reason] ?? r.reason}{r.note ? ` — ${r.note}` : ''}</p>
                      {r.sellerNote && <p className="mt-1 text-sm text-ink"><strong>Shop:</strong> {r.sellerNote}</p>}
                      {r.disputeNote && <p className="mt-1 text-sm text-ink"><strong>Khiếu nại:</strong> {r.disputeNote}</p>}
                      {r.shopDisputeNote && <p className="mt-1 text-sm text-ink"><strong>Shop khiếu nại:</strong> {r.shopDisputeNote}</p>}
                      {r.resolution && <p className="mt-1 text-sm text-emerald-700"><strong>Kết luận sàn:</strong> {r.resolution}</p>}
                      <ul className="mt-2 flex flex-col gap-1">
                        {r.items.map((i) => (
                          <li key={i.id} className="flex items-center gap-2 text-xs text-ink-soft">
                            {i.image && <img src={i.image} alt="" className="h-8 w-8 rounded border border-line object-cover" />}
                            <span className="text-ink">{i.productName}</span>{i.skuValue ? ` (${i.skuValue})` : ''} × {i.quantity} · {formatVND(i.refund)}
                          </li>
                        ))}
                      </ul>
                      <EvidenceGallery items={r.images} size={56} />
                      <p className="tnum mt-2 text-sm font-semibold text-ink">Tổng hoàn: {formatVND(r.refundAmount)}</p>
                      <RefundStatus
                        refunds={r.refunds}
                        canMark={(f) => f.method === 'VNPAY' || f.method === 'VIETQR'}
                        onMark={(refundId, body) => manageReturnsControllerMarkRefundPaid(r.id, refundId, body)}
                        onDone={() => queryClient.invalidateQueries({ queryKey: ['/manage/returns'] })}
                      />
                    </div>
                    <div className="flex shrink-0 flex-col gap-2">
                      <Link to={`/admin/returns/${r.id}`} className="btn btn--ghost btn--sm inline-flex items-center justify-center gap-1">Xem hồ sơ chi tiết</Link>
                    {r.status === 'DISPUTED' && (
                      <>
                        <Button className="btn--sm inline-flex items-center gap-1" onClick={() => setDialog({ item: r, decision: 'APPROVE_RETURN' })}><Check size={14} />Chấp nhận trả hàng</Button>
                        <Button variant="ghost" className="btn--sm inline-flex items-center gap-1" onClick={() => setDialog({ item: r, decision: 'REJECT' })}><X size={14} />Giữ từ chối</Button>
                      </>
                    )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {dialog && <ResolveDialog item={dialog.item} decision={dialog.decision} onClose={() => setDialog(null)} />}
    </div>
  );
}
