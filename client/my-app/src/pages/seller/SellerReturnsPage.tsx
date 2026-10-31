import { useEffect, useState } from 'react';
import { EvidenceGallery } from '../../components/returns/EvidenceGallery';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import {
  sellerReturnsControllerApprove,
  sellerReturnsControllerDetail,
  sellerReturnsControllerList,
  sellerReturnsControllerMarkRefundPaid,
  sellerReturnsControllerOpenChat,
  sellerReturnsControllerReceive,
  sellerReturnsControllerReject,
} from '../../api/hooks';
import type { SellerReturnsControllerList200Item, SellerReturnsControllerListParams } from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { isNoGoodsReason, RETURN_REASON, RETURN_STATUS, SHOP_RESPONSE_HOURS } from '../../components/returns/returnLabels';
import { RefundStatus } from '../../components/returns/RefundStatus';
import { formatVND } from '../../lib/format';

type Status = NonNullable<SellerReturnsControllerListParams['status']>;
type Ret = SellerReturnsControllerList200Item;

const TABS: Array<[Status | undefined, string]> = [
  [undefined, 'Tất cả'],
  ['REQUESTED', 'Chờ xử lý'],
  ['SHIPPING_BACK', 'Đang gửi về'],
  ['APPROVED', 'Chờ người mua gửi'],
  ['REFUNDED', 'Đã xử lý trả'],
  ['REJECTED', 'Từ chối'],
  ['DISPUTED', 'Khiếu nại'],
];

/** GĐ8.3–8.4: shop duyệt/từ chối yêu cầu trả, nhận hàng và chọn nhập kho / loại bỏ từng dòng. */
export function SellerReturnsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status | undefined>('REQUESTED');
  // ?focus=<id> (mở từ thông báo): chuyển sang đúng tab trạng thái của yêu cầu, cuộn tới và làm nổi nó
  const [params] = useSearchParams();
  const focusId = Number(params.get('focus')) || null;
  useEffect(() => {
    if (!focusId) return;
    sellerReturnsControllerDetail(focusId)
      .then((res) => {
        const st = res.data.status as Status;
        setStatus(TABS.some(([k]) => k === st) ? st : undefined);
      })
      .catch(() => setStatus(undefined));
  }, [focusId]);
  const [rejectFor, setRejectFor] = useState<Ret | null>(null);
  const [receiveFor, setReceiveFor] = useState<Ret | null>(null);
  const list = useQuery({
    queryKey: ['/seller/returns', status],
    queryFn: () => sellerReturnsControllerList(status ? { status } : undefined).then((r) => r.data),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['/seller/returns'] });
  useEffect(() => {
    if (focusId && list.data?.some((r) => r.id === focusId)) {
      document.getElementById(`return-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusId, list.data]);
  const navigate = useNavigate();
  // Nhắn riêng người mua để hỏi thêm thông tin (ảnh/video chưa đủ để kết luận)
  const openChat = useMutation({
    mutationFn: (r: SellerReturnsControllerList200Item) => sellerReturnsControllerOpenChat(r.id).then((res) => res.data),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['/chat/conversations'] });
      navigate(`/seller/chat?conversationId=${data.conversationId}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const approve = useMutation({
    mutationFn: (id: number) => sellerReturnsControllerApprove(id, {}),
    onSuccess: () => {
      toast.success('Đã duyệt, mã vận đơn chiều về đã gửi cho người mua');
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Trả hàng</h1>
        <p className="mt-1 text-sm text-ink-soft">Người mua trả từng dòng, từng số lượng trong 7 ngày sau khi nhận. Tiền hoàn tính theo giá đã bán (không gồm phí ship) và trừ vào doanh thu của shop.</p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-paper-emit">
        {TABS.map(([k, label]) => (
          <button key={label} onClick={() => setStatus(k)} className={clsx('px-4 py-2 text-sm font-medium', status === k ? 'border-b-2 border-accent text-accent' : 'text-ink-soft hover:text-ink')}>
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {list.data?.map((r) => (
          <article
            key={r.id}
            id={`return-${r.id}`}
            className={clsx('rounded-xl bg-white p-4 shadow-[var(--shadow-card)]', r.id === focusId && 'ring-2 ring-accent')}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <span className="font-semibold text-ink">Yêu cầu #{r.id}</span>
                <span className="text-ink-soft"> · đơn </span>
                <Link to={`/seller/orders/${r.orderId}`} className="text-accent hover:underline">
                  #{r.orderId}
                </Link>
                <span className="text-ink-soft"> · {RETURN_REASON[r.reason]} · {new Date(r.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', RETURN_STATUS[r.status].cls)}>{RETURN_STATUS[r.status].text}</span>
            </div>
            {r.note && <p className="mt-1 text-sm text-ink">“{r.note}”</p>}
            {sellerNextStep(r) && (
              <p className="mt-2 flex items-start gap-1.5 rounded-md bg-paper-emit/60 px-2.5 py-1.5 text-xs text-ink">
                <ArrowRight size={13} className="mt-0.5 shrink-0" aria-hidden />
                <span>{sellerNextStep(r)}</span>
              </p>
            )}
            <EvidenceGallery items={r.images ?? []} />
            <RefundStatus
              refunds={r.refunds}
              canMark={(refund) => refund.method === 'COD_TRANSFER'}
              onMark={(refundId, body) => sellerReturnsControllerMarkRefundPaid(r.id, refundId, body)}
              onDone={refresh}
            />
            <ul className="mt-2 text-sm text-ink-soft">
              {r.items.map((i) => (
                <li key={i.id}>
                  SKU #{i.skuId} × {i.quantity} — {formatVND(i.refund)}
                  {i.disposition !== 'PENDING' && ` · ${i.disposition === 'RESTOCK' ? 'đã nhập lại kho' : 'loại bỏ'}`}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                Hoàn: <b className="text-ink">{formatVND(r.refundAmount)}</b>
                {r.returnTrackingCode && <span className="text-ink-soft"> · mã chiều về {r.returnTrackingCode}</span>}
                {r.sellerNote && <span className="text-ink-soft"> · ghi chú: {r.sellerNote}</span>}
              </span>
              <span className="flex gap-2">
                <Button
                  variant="ghost"
                  className="btn--sm"
                  loading={openChat.isPending && openChat.variables?.id === r.id}
                  onClick={() => openChat.mutate(r)}
                  title="Nhắn riêng người mua để hỏi thêm thông tin"
                >
                  <MessageCircle className="h-4 w-4" /> Nhắn khách
                </Button>
                {r.status === 'REQUESTED' && (
                  <>
                    <Button className="btn--sm" loading={approve.isPending} onClick={() => approve.mutate(r.id)}>
                      {isNoGoodsReason(r.reason) ? `Đồng ý hoàn ${formatVND(r.refundAmount)}` : 'Đồng ý trả'}
                    </Button>
                    <Button variant="ghost" className="btn--sm text-error" onClick={() => setRejectFor(r)}>
                      Từ chối
                    </Button>
                  </>
                )}
                {r.status === 'SHIPPING_BACK' && (
                  <Button className="btn--sm" onClick={() => setReceiveFor(r)}>
                    Đã nhận hàng
                  </Button>
                )}
              </span>
            </div>
          </article>
        ))}
        {list.data && !list.data.length && <p className="rounded-xl bg-white p-8 text-center text-sm text-ink-soft shadow-[var(--shadow-card)]">Không có yêu cầu nào.</p>}
      </div>
      {rejectFor && <RejectDialog ret={rejectFor} onClose={() => setRejectFor(null)} onDone={refresh} />}
      {receiveFor && <ReceiveDialog ret={receiveFor} onClose={() => setReceiveFor(null)} onDone={refresh} />}
    </div>
  );
}

function RejectDialog({ ret, onClose, onDone }: { ret: Ret; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const m = useMutation({
    mutationFn: () => sellerReturnsControllerReject(ret.id, { reason }),
    onSuccess: () => {
      toast.success('Đã từ chối yêu cầu');
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={onClose} title={`Từ chối yêu cầu #${ret.id}`}>
      <div className="space-y-3 text-sm">
        <p className="text-ink-soft">Lý do gửi cho người mua. Người mua có thể khiếu nại để sàn xem xét.</p>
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

function ReceiveDialog({ ret, onClose, onDone }: { ret: Ret; onClose: () => void; onDone: () => void }) {
  const [disp, setDisp] = useState<Record<number, 'RESTOCK' | 'DISCARD'>>(() => Object.fromEntries(ret.items.map((i) => [i.id, 'RESTOCK' as const])));
  const m = useMutation({
    mutationFn: () => sellerReturnsControllerReceive(ret.id, { items: ret.items.map((i) => ({ itemId: i.id, disposition: disp[i.id] })) }),
    onSuccess: () => {
      toast.success(`Đã nhận hàng và hoàn ${formatVND(ret.refundAmount)}`);
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={() => !m.isPending && onClose()} title={`Nhận hàng trả #${ret.id}`}>
      <div className="space-y-3 text-sm">
        {ret.items.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-3">
            <span className="text-ink">
              SKU #{i.skuId} × {i.quantity}
            </span>
            <select className="input" value={disp[i.id]} onChange={(e) => setDisp((d) => ({ ...d, [i.id]: e.target.value as 'RESTOCK' | 'DISCARD' }))}>
              <option value="RESTOCK">Nhập lại kho</option>
              <option value="DISCARD">Hỏng, loại bỏ</option>
            </select>
          </div>
        ))}
        <p className="text-xs text-ink-soft">Xác nhận sẽ ghi hoàn {formatVND(ret.refundAmount)} cho người mua và trừ doanh thu tương ứng của shop.</p>
        <div className="flex justify-end">
          <Button className="btn--sm" loading={m.isPending} onClick={() => m.mutate()}>
            Xác nhận đã nhận
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Việc shop cần làm tiếp theo với yêu cầu (hiện ngay trên thẻ). */
function sellerNextStep(r: Ret): string | null {
  switch (r.status) {
    case 'REQUESTED': {
      const due = new Date(new Date(r.createdAt).getTime() + SHOP_RESPONSE_HOURS * 3_600_000);
      return `Xem minh chứng (nhắn khách nếu cần), rồi Đồng ý hoặc Từ chối trước ${due.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}${due.getTime() < Date.now() ? ' (đã quá hạn)' : ''} — quá hạn, người mua có thể khiếu nại lên sàn.`;
    }
    case 'APPROVED':
      return `Đang chờ người mua gửi hàng về với mã ${r.returnTrackingCode ?? ''}.`;
    case 'SHIPPING_BACK':
      return `Người mua đã gửi hàng (mã ${r.returnTrackingCode ?? ''}). Khi nhận được kiện, kiểm tra hàng rồi bấm "Đã nhận hàng" và chọn nhập lại kho / loại bỏ từng dòng.`;
    case 'DISPUTED':
      return 'Sàn đang phân xử yêu cầu này.';
    default:
      return null;
  }
}
