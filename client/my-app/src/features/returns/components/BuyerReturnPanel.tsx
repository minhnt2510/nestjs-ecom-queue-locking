import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  buyerReturnsControllerCancel,
  buyerReturnsControllerCreate,
  buyerReturnsControllerDispute,
  buyerReturnsControllerEligibility,
  buyerReturnsControllerMine,
  buyerReturnsControllerShipped,
} from '../../../api/hooks';
import type { BuyerReturnsControllerCreateBody } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { formatVND } from '../../../shared/lib/format';
import { isNoGoodsReason, isShopOverdue, RETURN_REASON, RETURN_STATUS, SHOP_RESPONSE_HOURS } from '../lib/returnLabels';
import { EvidenceGallery } from './EvidenceGallery';
import { RefundStatus } from './RefundStatus';
import { isVideo, mediaSrc, uploadEvidence } from '../../../shared/lib/media';
import { ArrowRight, ImagePlus, MessageCircle, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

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
  // ?return=<id> (mở từ thông báo): cuộn tới và làm nổi đúng yêu cầu
  const [params] = useSearchParams();
  const focusId = Number(params.get('return')) || null;
  const focusRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focusId && focusRef.current) focusRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, requests.length]);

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
          {e.blockedReason && <p className="mt-0.5 text-xs text-ink-soft">{e.blockedReason}</p>}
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
            <li
              key={r.id}
              ref={r.id === focusId ? focusRef : undefined}
              className={clsx('rounded-lg border p-3 text-sm', r.id === focusId ? 'border-accent ring-2 ring-accent/20' : 'border-paper-emit')}
            >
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
              <EvidenceGallery items={r.images ?? []} size={48} />
              {r.sellerNote && <div className="mt-1 text-xs text-ink">Shop: {r.sellerNote}</div>}
              {r.shopDisputeNote && <div className="mt-1 text-xs text-ink">Shop khiếu nại lên sàn: {r.shopDisputeNote}</div>}
              {r.resolution && <div className="mt-1 text-xs text-ink">Sàn kết luận: {r.resolution}</div>}
              <RefundStatus refunds={r.refunds} />
              <NextStep r={r} />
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
                {r.status !== 'CANCELLED' && (
                  <Link
                    to={`/chat?sellerId=${r.shopId}`}
                    className="btn btn--ghost btn--sm inline-flex items-center gap-1"
                  >
                    <MessageCircle className="h-4 w-4" /> Nhắn shop
                  </Link>
                )}
                {((r.status === 'REJECTED' && !r.resolution) || (r.status === 'REQUESTED' && isShopOverdue(r.createdAt))) && (
                  <Button variant="ghost" className="btn--sm" onClick={() => setDisputeFor(r.id)}>
                    Khiếu nại lên sàn
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && <CreateReturnDialog orderId={orderId} lines={e.lines} notReceived={e.canReportNotReceived ? e.notReceivedRefund : null} onClose={() => setOpen(false)} onDone={refresh} />}

      {disputeFor && (
        <Dialog open onClose={() => setDisputeFor(null)} title="Khiếu nại lên sàn">
          <div className="space-y-3 text-sm">
            <p className="text-ink-soft">Mô tả vấn đề để sàn xem xét — vì sao bạn không đồng ý với quyết định của shop, hoặc shop chưa phản hồi (tối thiểu 10 ký tự).</p>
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
  notReceived,
  onClose,
  onDone,
}: {
  orderId: number;
  lines: Array<{ snapshotId: number; productName: string; skuValue: string; price: number; quantity: number; returnable: number }>;
  /** Số tiền hoàn nếu báo chưa nhận được hàng; null = không báo được (đã trả một phần) */
  notReceived: number | null;
  onClose: () => void;
  onDone: () => void;
}) {
  // Trả theo đơn: mặc định trả toàn bộ sản phẩm của đơn (đủ số lượng đã mua).
  // Đơn nhiều sản phẩm thì bỏ chọn được dòng không cần trả — không nhập số lượng.
  const returnable = lines.filter((l) => l.returnable > 0);
  const multi = returnable.length > 1;
  const [selected, setSelected] = useState<Set<number>>(() => new Set(returnable.map((l) => l.snapshotId)));
  const toggle = (id: number) =>
    setSelected((x) => {
      const next = new Set(x);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const [reason, setReason] = useState<Reason>('DAMAGED');
  const [note, setNote] = useState('');
  // Bằng chứng: ảnh/video tình trạng hàng (bắt buộc trừ khi đổi ý)
  const [evidence, setEvidence] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const noGoods = isNoGoodsReason(reason);
  const needEvidence = reason !== 'CHANGED_MIND' && !noGoods;
  const MAX_EVIDENCE = 6;
  const onPickFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []).slice(0, MAX_EVIDENCE - evidence.length);
    if (!files.length) return;
    const tooBig = files.find((f) => f.size > (f.type.startsWith('video/') ? 30 : 5) * 1024 * 1024);
    if (tooBig) {
      toast.error(`"${tooBig.name}" quá lớn (ảnh ≤ 5 MB, video ≤ 30 MB)`);
      return;
    }
    setUploading(true);
    try {
      const up = await uploadEvidence(files);
      setEvidence((x) => [...x, ...up.map((u) => u.url)].slice(0, MAX_EVIDENCE));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };
  // Chưa nhận được hàng: luôn cả đơn (server cũng tự lấy đủ dòng) và hoàn cả phí ship.
  const items = noGoods
    ? returnable.map((l) => ({ snapshotId: l.snapshotId, quantity: l.returnable }))
    : returnable.filter((l) => selected.has(l.snapshotId)).map((l) => ({ snapshotId: l.snapshotId, quantity: l.returnable }));
  const total = noGoods ? (notReceived ?? 0) : items.reduce((s, i) => s + (lines.find((l) => l.snapshotId === i.snapshotId)?.price ?? 0) * i.quantity, 0);
  const create = useMutation({
    mutationFn: () =>
      buyerReturnsControllerCreate({ orderId, items, reason, ...(note.trim() ? { note: note.trim() } : {}), ...(evidence.length ? { images: evidence } : {}) }),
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
        <p className="text-xs text-ink-soft">
          {noGoods
            ? 'Đơn báo đã giao nhưng bạn chưa nhận được: không cần gửi trả. Shop kiểm tra với đơn vị vận chuyển rồi đồng ý hoàn cả đơn hoặc từ chối kèm lý do.'
            : <>Trả lại toàn bộ sản phẩm của đơn{multi ? ' — bỏ chọn sản phẩm bạn muốn giữ lại.' : '.'}</>}
        </p>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-soft">
            <tr>
              <th className="py-1 font-medium">Sản phẩm</th>
              <th className="py-1 text-right font-medium">Số lượng</th>
              <th className="py-1 text-right font-medium">Thành tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper-emit">
            {returnable.map((l) => (
              <tr key={l.snapshotId} className={clsx(!noGoods && !selected.has(l.snapshotId) && 'opacity-50')}>
                <td className="py-2">
                  <label className={clsx('flex items-start gap-2', multi && 'cursor-pointer')}>
                    {multi && !noGoods && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={selected.has(l.snapshotId)}
                        onChange={() => toggle(l.snapshotId)}
                      />
                    )}
                    <span>
                      <span className="block text-ink">{l.productName}</span>
                      <span className="block text-xs text-ink-soft">
                        {l.skuValue} · {formatVND(l.price)}
                      </span>
                    </span>
                  </label>
                </td>
                <td className="tnum py-2 text-right text-ink">×{l.returnable}</td>
                <td className="tnum py-2 text-right text-ink">{formatVND(l.price * l.returnable)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <label className="block">
          <span className="mb-1 block font-medium text-ink">Lý do</span>
          <select className="input w-full" value={reason} onChange={(ev) => setReason(ev.target.value as Reason)}>
            {Object.entries(RETURN_REASON).map(([k, v]) => (
              <option key={k} value={k} disabled={isNoGoodsReason(k) && notReceived === null}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium text-ink">Mô tả {reason === 'OTHER' ? '(bắt buộc)' : '(tùy chọn)'}</span>
          <textarea className="input w-full" rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} placeholder={noGoods ? 'Ví dụ: không có shipper gọi, hàng không có ở địa chỉ nhận, người nhận khác…' : 'Mô tả tình trạng hàng: vỡ ở đâu, thiếu gì, khác mô tả thế nào…'} />
        </label>
        <div>
          <span className="mb-1 block font-medium text-ink">
            Ảnh / video bằng chứng {needEvidence ? <span className="text-error">(bắt buộc ít nhất 1)</span> : '(tùy chọn)'}
          </span>
          <p className="mb-2 text-xs text-ink-soft">Chụp rõ tình trạng sản phẩm, tem nhãn và kiện hàng; nên có video quay lúc mở hộp. Tối đa {MAX_EVIDENCE} tệp — ảnh ≤ 5 MB, video ≤ 30 MB (MP4/WEBM/MOV).</p>
          <div className="flex flex-wrap gap-2">
            {evidence.map((u) => (
              <div key={u} className="relative h-16 w-16 overflow-hidden rounded border border-line bg-black/5">
                {isVideo(u) ? <video src={mediaSrc(u)} muted className="h-full w-full object-cover" /> : <img src={mediaSrc(u)} alt="" className="h-full w-full object-cover" />}
                <button type="button" aria-label="Bỏ tệp" onClick={() => setEvidence((x) => x.filter((y) => y !== u))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button>
              </div>
            ))}
            {evidence.length < MAX_EVIDENCE && (
              <label className={clsx('flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded border border-dashed border-line-strong text-[10px] text-ink-soft hover:border-accent hover:text-accent', uploading && 'pointer-events-none opacity-50')}>
                <ImagePlus size={18} />
                {uploading ? 'Đang tải…' : 'Thêm'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/webm,video/quicktime" multiple className="hidden" onChange={(ev) => { void onPickFiles(ev.target.files); ev.target.value = ''; }} />
              </label>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ink-soft">
            Dự kiến hoàn: <b className="text-ink">{formatVND(Math.round(total))}</b> {noGoods ? '(cả đơn, gồm phí ship)' : '(không gồm phí ship)'}
          </span>
          <Button className="btn--sm" disabled={!items.length || (reason === 'OTHER' && !note.trim()) || (needEvidence && !evidence.length) || uploading} loading={create.isPending} onClick={() => create.mutate()}>
            {noGoods ? 'Báo chưa nhận được hàng' : 'Gửi yêu cầu'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Hướng dẫn "bước tiếp theo" theo trạng thái — người mua luôn biết mình cần làm gì / đang chờ ai. */
function NextStep({
  r,
}: {
  r: { status: string; createdAt: string; returnTrackingCode: string | null; refundAmount: number; resolution: string | null; disputedBy?: string | null };
}) {
  const fmt = (d: Date) => d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  let body: React.ReactNode = null;
  switch (r.status) {
    case 'REQUESTED':
      body = isShopOverdue(r.createdAt) ? (
        <>
          Shop chưa phản hồi đúng hạn ({SHOP_RESPONSE_HOURS} giờ). Bạn có thể chờ thêm, hoặc bấm <b>"Khiếu nại lên sàn"</b> để sàn xem xét.
        </>
      ) : (
        <>
          Chờ shop phản hồi trước <b>{fmt(new Date(new Date(r.createdAt).getTime() + SHOP_RESPONSE_HOURS * 3_600_000))}</b>. Quá hạn, bạn có thể
          khiếu nại lên sàn.
        </>
      );
      break;
    case 'APPROVED':
      body = (
        <ol className="ml-4 list-decimal space-y-0.5">
          <li>Đóng gói sản phẩm, ghi mã gửi trả <b className="tnum">{r.returnTrackingCode}</b> lên kiện hàng.</li>
          <li>Gửi kiện tại bưu cục hoặc giao cho shipper đến lấy.</li>
          <li>
            Bấm <b>"Đã gửi hàng về shop"</b> bên dưới để shop biết và theo dõi.
          </li>
        </ol>
      );
      break;
    case 'SHIPPING_BACK':
      body = <>Hàng đang trên đường về shop. Khi shop nhận và kiểm tra xong, khoản hoàn <b>{formatVND(r.refundAmount)}</b> sẽ được ghi nhận cho bạn.</>;
      break;
    case 'RECEIVED':
    case 'REFUNDED':
      body = <>Shop đã nhận hàng trả. Khoản hoàn <b>{formatVND(r.refundAmount)}</b> được chuyển về cho bạn: đơn COD do shop chuyển khoản, đơn VNPAY do sàn hoàn qua cổng. Mã giao dịch hiện ở trên khi đã chuyển.</>;
      break;
    case 'REJECTED':
      body = r.resolution ? <>{r.disputedBy === 'SHOP' ? 'Sàn đã xem xét và chấp nhận khiếu nại của shop.' : 'Sàn đã xem xét và giữ quyết định từ chối.'}</> : <>Nếu không đồng ý với lý do của shop, bấm <b>"Khiếu nại lên sàn"</b> để sàn phân xử.</>;
      break;
    case 'DISPUTED':
      body = r.disputedBy === 'SHOP'
        ? <>Shop đã chuyển yêu cầu lên sàn. Sàn xem bằng chứng của hai bên và gửi kết quả qua thông báo; bạn có thể nhắn shop để bổ sung thông tin.</>
        : <>Sàn đang xem xét yêu cầu. Kết quả sẽ được gửi qua thông báo.</>;
      break;
  }
  if (!body) return null;
  return (
    <div className="mt-2 rounded-md bg-paper-emit/60 p-2.5 text-xs text-ink">
      <div className="mb-1 flex items-center gap-1 font-semibold">
        <ArrowRight size={13} aria-hidden /> Bước tiếp theo
      </div>
      {body}
    </div>
  );
}

