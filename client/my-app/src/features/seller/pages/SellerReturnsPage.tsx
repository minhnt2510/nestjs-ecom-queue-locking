import { useEffect, useState } from 'react';
import { EvidenceGallery } from '../../returns/components/EvidenceGallery';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Flag, ImagePlus, MessageCircle, X } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  sellerReturnsControllerApprove,
  sellerReturnsControllerDetail,
  sellerReturnsControllerList,
  sellerReturnsControllerMarkRefundPaid,
  sellerReturnsControllerOpenChat,
  sellerReturnsControllerReceive,
  sellerReturnsControllerReject,
  sellerReturnsControllerShopDispute,
} from '../../../api/hooks';
import type { SellerReturnsControllerList200Item, SellerReturnsControllerListParams } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { isNoGoodsReason, RETURN_REASON, RETURN_STATUS, SHOP_RESPONSE_HOURS } from '../../returns/lib/returnLabels';
import { RefundStatus } from '../../returns/components/RefundStatus';
import { formatVND } from '../../../shared/lib/format';
import { isVideo, mediaSrc, uploadEvidence } from '../../../shared/lib/media';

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
  const [disputeFor, setDisputeFor] = useState<Ret | null>(null);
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
            {r.status === 'DISPUTED' && <DisputeInfo r={r} />}
            {r.resolution && (
              <p className="mt-2 rounded-md bg-paper-emit px-2.5 py-1.5 text-xs text-ink">
                <b>Kết luận của sàn:</b> {r.resolution}
              </p>
            )}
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
                {(r.status === 'REQUESTED' || r.status === 'SHIPPING_BACK') && !r.resolution && (
                  <Button variant="ghost" className="btn--sm" onClick={() => setDisputeFor(r)} title="Đưa yêu cầu lên sàn phân xử">
                    <Flag className="h-4 w-4" /> Khiếu nại lên sàn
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
      {disputeFor && <ShopDisputeDialog ret={disputeFor} onClose={() => setDisputeFor(null)} onDone={refresh} />}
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

/** UC25: ai khiếu nại, ở bước nào, lý do và bằng chứng của shop. */
function DisputeInfo({ r }: { r: Ret }) {
  const byShop = r.disputedBy === 'SHOP';
  return (
    <div className="mt-2 rounded-md border border-line bg-paper-emit/60 px-2.5 py-2 text-xs text-ink">
      <p className="font-semibold">{byShop ? 'Shop đã khiếu nại lên sàn' : 'Người mua đã khiếu nại lên sàn'}</p>
      <p className="mt-0.5 text-ink-soft">{byShop ? r.shopDisputeNote : r.disputeNote}</p>
      {byShop && <EvidenceGallery items={r.shopDisputeImages ?? []} size={52} />}
    </div>
  );
}

/** UC25: shop khiếu nại yêu cầu trả hàng lên sàn, kèm lý do và ảnh/video bằng chứng. */
function ShopDisputeDialog({ ret, onClose, onDone }: { ret: Ret; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const m = useMutation({
    mutationFn: () => sellerReturnsControllerShopDispute(ret.id, { note: note.trim(), images: files }),
    onSuccess: () => {
      toast.success('Đã gửi khiếu nại lên sàn');
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const pick = async (list: FileList | null) => {
    const picked = Array.from(list ?? []).slice(0, 6 - files.length);
    if (!picked.length) return;
    setUploading(true);
    try {
      const up = await uploadEvidence(picked);
      setFiles((f) => [...f, ...up.map((u) => u.url)]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };
  return (
    <Dialog open onClose={() => !m.isPending && onClose()} title={`Khiếu nại yêu cầu #${ret.id} lên sàn`}>
      <div className="space-y-3 text-sm">
        <p className="text-ink-soft">
          {ret.status === 'SHIPPING_BACK'
            ? 'Dùng khi hàng trả về không đúng như yêu cầu (sai hàng, thiếu, hư hỏng do người mua...). Khoản hoàn sẽ tạm giữ cho tới khi sàn kết luận.'
            : 'Dùng khi bạn cho rằng yêu cầu không hợp lệ và muốn sàn xem xét thay vì tự từ chối.'}
        </p>
        <textarea
          className="input w-full"
          rows={4}
          maxLength={1000}
          placeholder="Mô tả lý do khiếu nại (ít nhất 10 ký tự)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {files.map((u) => (
            <div key={u} className="relative h-14 w-14 overflow-hidden rounded border border-line">
              {isVideo(u) ? <video src={mediaSrc(u)} muted className="h-full w-full object-cover" /> : <img src={mediaSrc(u)} alt="Bằng chứng" className="h-full w-full object-cover" />}
              <button type="button" aria-label="Bỏ tệp" className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white" onClick={() => setFiles((f) => f.filter((x) => x !== u))}>
                <X size={11} />
              </button>
            </div>
          ))}
          {files.length < 6 && (
            <label className={clsx('grid h-14 w-14 cursor-pointer place-items-center rounded border border-dashed border-line-strong text-ink-soft hover:border-accent hover:text-accent', uploading && 'opacity-60')}>
              {uploading ? <span className="text-[10px]">Đang tải…</span> : <ImagePlus size={16} />}
              <input type="file" hidden multiple accept="image/*,video/mp4,video/webm,video/quicktime" disabled={uploading} onChange={(e) => void pick(e.target.files)} />
            </label>
          )}
        </div>
        <p className="text-xs text-ink-soft">Ảnh/video bằng chứng (không bắt buộc, tối đa 6 tệp).</p>
        <div className="flex justify-end">
          <Button className="btn--sm" disabled={note.trim().length < 10 || uploading} loading={m.isPending} onClick={() => m.mutate()}>
            Gửi khiếu nại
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
      return r.disputedBy === 'SHOP' ? 'Bạn đã khiếu nại, sàn đang phân xử. Khoản hoàn được giữ tới khi có kết luận.' : 'Người mua đã khiếu nại, sàn đang phân xử yêu cầu này.';
    default:
      return null;
  }
}
