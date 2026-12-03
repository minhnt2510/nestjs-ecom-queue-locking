import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { errorMessage } from '@/features/auth/context/AuthContext';
import {
  buyerReturnsControllerCancel,
  buyerReturnsControllerCreate,
  buyerReturnsControllerDispute,
  buyerReturnsControllerEligibility,
  buyerReturnsControllerMine,
  buyerReturnsControllerShipped,
} from '@/api/hooks';
import type { BuyerReturnsControllerCreateBody } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { formatVND } from '@/utils/format';
import { isNoGoodsReason, isShopOverdue, RETURN_REASON, RETURN_STATUS, SHOP_RESPONSE_HOURS } from '@/features/returns/constants/returnLabels';
import { EvidenceGallery } from './EvidenceGallery';
import { RefundStatus } from './RefundStatus';
import { isVideo, mediaSrc, uploadEvidence } from '@/utils/media';
import { ArrowRight, ImagePlus, MessageCircle, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { tr } from '@/lib/i18n';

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
      toast.success(tr('returns.da_cap_nhat_yeu_cau_tra'));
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
          <h2 className="font-semibold text-ink">{tr('returns.tra_hang_hoan_tien')}</h2>
          {e.deadlineAt && <p className="text-xs text-ink-soft">{tr('returns.duoc_yeu_cau_tra_trong_7')} {new Date(e.deadlineAt).toLocaleString('vi-VN')}.</p>}
          {e.blockedReason && <p className="mt-0.5 text-xs text-ink-soft">{e.blockedReason}</p>}
        </div>
        {e.canRequest && (
          <Button className="btn--sm" onClick={() => setOpen(true)}>
            {tr('returns.yeu_cau_tra_hang')}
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
                  {tr('returns.yeu_cau')}{r.id} · {RETURN_REASON[r.reason]}
                </span>
                <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', RETURN_STATUS[r.status].cls)}>{RETURN_STATUS[r.status].text}</span>
              </div>
              <div className="mt-1 text-xs text-ink-soft">
                {r.items.length} {tr('returns.dong_hoan')} {formatVND(r.refundAmount)}
                {r.returnTrackingCode && tr('returns.ma_gui_tra', { returnTrackingCode: r.returnTrackingCode })}
              </div>
              <EvidenceGallery items={r.images ?? []} size={48} />
              {r.disputedBy === 'SHOP' && r.disputeNote && <div className="mt-1 text-xs text-ink">{tr('returns.shop_khieu_nai_len_san')} {r.disputeNote}</div>}
              {r.resolution && <div className="mt-1 text-xs text-ink">{tr('returns.san_ket_luan')} {r.resolution}</div>}
              <RefundStatus refunds={r.refunds ?? []} />
              <NextStep r={r} />
              <div className="mt-2 flex flex-wrap gap-2">
                {r.status === 'APPROVED' && (
                  <Button className="btn--sm" loading={act.isPending} onClick={() => act.mutate({ id: r.id, kind: 'shipped' })}>
                    {tr('returns.da_gui_hang_ve_shop')}
                  </Button>
                )}
                {(r.status === 'REQUESTED' || r.status === 'APPROVED') && (
                  <Button variant="ghost" className="btn--sm text-error" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, kind: 'cancel' })}>
                    {tr('returns.huy_yeu_cau')}
                  </Button>
                )}
                {r.status !== 'CANCELLED' && (
                  <Link
                    to={`/chat?sellerId=${r.sellerId}`}
                    className="btn btn--ghost btn--sm inline-flex items-center gap-1"
                  >
                    <MessageCircle className="h-4 w-4" /> {tr('returns.nhan_shop')}
                  </Link>
                )}
                {((r.status === 'REJECTED' && !r.resolution) || (r.status === 'REQUESTED' && isShopOverdue(r.createdAt))) && (
                  <Button variant="ghost" className="btn--sm" onClick={() => setDisputeFor(r.id)}>
                    {tr('returns.khieu_nai_len_san')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && <CreateReturnDialog orderId={orderId} lines={e.lines} notReceived={e.canReportNotReceived ? e.notReceivedRefund : null} onClose={() => setOpen(false)} onDone={refresh} />}

      {disputeFor && (
        <Dialog open onClose={() => setDisputeFor(null)} title={tr('returns.khieu_nai_len_san')}>
          <div className="space-y-3 text-sm">
            <p className="text-ink-soft">{tr('returns.mo_ta_van_de_de_san')}</p>
            <textarea className="input w-full" rows={4} maxLength={1000} value={disputeNote} onChange={(ev) => setDisputeNote(ev.target.value)} />
            <div className="flex justify-end">
              <Button className="btn--sm" disabled={disputeNote.trim().length < 10} loading={act.isPending} onClick={() => act.mutate({ id: disputeFor, kind: 'dispute' })}>
                {tr('returns.gui_khieu_nai')}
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
      toast.success(tr('returns.da_gui_yeu_cau_tra_hang'));
      onDone();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={() => !create.isPending && onClose()} title={tr('returns.yeu_cau_tra_hang')}>
      <div className="space-y-4 text-sm">
        <p className="text-xs text-ink-soft">
          {noGoods
            ? tr('returns.don_bao_da_giao_nhung_ban')
            : <>{tr('returns.tra_lai_toan_bo_san_pham')}{multi ? tr('returns.bo_chon_san_pham_ban_muon') : '.'}</>}
        </p>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-soft">
            <tr>
              <th className="py-1 font-medium">{tr('returns.san_pham')}</th>
              <th className="py-1 text-right font-medium">{tr('returns.so_luong')}</th>
              <th className="py-1 text-right font-medium">{tr('returns.thanh_tien')}</th>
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
          <span className="mb-1 block font-medium text-ink">{tr('returns.ly_do')}</span>
          <select className="input w-full" value={reason} onChange={(ev) => setReason(ev.target.value as Reason)}>
            {Object.entries(RETURN_REASON).map(([k, v]) => (
              <option key={k} value={k} disabled={isNoGoodsReason(k) && notReceived === null}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium text-ink">{tr('returns.mo_ta')} {reason === 'OTHER' ? tr('returns.bat_buoc') : tr('returns.tuy_chon')}</span>
          <textarea className="input w-full" rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} placeholder={noGoods ? tr('returns.vi_du_khong_co_shipper_goi') : tr('returns.mo_ta_tinh_trang_hang_vo')} />
        </label>
        <div>
          <span className="mb-1 block font-medium text-ink">
            {tr('returns.anh_video_bang_chung')} {needEvidence ? <span className="text-error">{tr('returns.bat_buoc_it_nhat_1')}</span> : tr('returns.tuy_chon')}
          </span>
          <p className="mb-2 text-xs text-ink-soft">{tr('returns.chup_ro_tinh_trang_san_pham')} {MAX_EVIDENCE} {tr('returns.tep_anh_5_mb_video_30')}</p>
          <div className="flex flex-wrap gap-2">
            {evidence.map((u) => (
              <div key={u} className="relative h-16 w-16 overflow-hidden rounded border border-line bg-black/5">
                {isVideo(u) ? <video src={mediaSrc(u)} muted className="h-full w-full object-cover" /> : <img src={mediaSrc(u)} alt="" className="h-full w-full object-cover" />}
                <button type="button" aria-label={tr('returns.bo_tep')} onClick={() => setEvidence((x) => x.filter((y) => y !== u))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button>
              </div>
            ))}
            {evidence.length < MAX_EVIDENCE && (
              <label className={clsx('flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded border border-dashed border-line-strong text-[10px] text-ink-soft hover:border-accent hover:text-accent', uploading && 'pointer-events-none opacity-50')}>
                <ImagePlus size={18} />
                {uploading ? tr('returns.dang_tai') : tr('returns.them')}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/webm,video/quicktime" multiple className="hidden" onChange={(ev) => { void onPickFiles(ev.target.files); ev.target.value = ''; }} />
              </label>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ink-soft">
            {tr('returns.du_kien_hoan')} <b className="text-ink">{formatVND(Math.round(total))}</b> {noGoods ? tr('returns.ca_don_gom_phi_ship') : tr('returns.khong_gom_phi_ship')}
          </span>
          <Button className="btn--sm" disabled={!items.length || (reason === 'OTHER' && !note.trim()) || (needEvidence && !evidence.length) || uploading} loading={create.isPending} onClick={() => create.mutate()}>
            {noGoods ? tr('returns.bao_chua_nhan_duoc_hang') : tr('returns.gui_yeu_cau')}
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
          {tr('returns.shop_chua_phan_hoi_dung_han')}{SHOP_RESPONSE_HOURS} {tr('returns.gio_ban_co_the_cho_them')} <b>{tr('returns.khieu_nai_len_san_2')}</b> {tr('returns.de_san_xem_xet')}
        </>
      ) : (
        <>
          {tr('returns.cho_shop_phan_hoi_truoc')} <b>{fmt(new Date(new Date(r.createdAt).getTime() + SHOP_RESPONSE_HOURS * 3_600_000))}</b>{tr('returns.qua_han_ban_co_the_khieu')}
        </>
      );
      break;
    case 'APPROVED':
      body = (
        <ol className="ml-4 list-decimal space-y-0.5">
          <li>{tr('returns.dong_goi_san_pham_ghi_ma')} <b className="tnum">{r.returnTrackingCode}</b> {tr('returns.len_kien_hang')}</li>
          <li>{tr('returns.gui_kien_tai_buu_cuc_hoac')}</li>
          <li>
            {tr('returns.bam')} <b>{tr('returns.da_gui_hang_ve_shop_2')}</b> {tr('returns.ben_duoi_de_shop_biet_va')}
          </li>
        </ol>
      );
      break;
    case 'SHIPPING_BACK':
      body = <>{tr('returns.hang_dang_tren_duong_ve_shop')} <b>{formatVND(r.refundAmount)}</b> {tr('returns.se_duoc_ghi_nhan_cho_ban')}</>;
      break;
    case 'RECEIVED':
    case 'REFUNDED':
      body = <>{tr('returns.shop_da_nhan_hang_tra_khoan')} <b>{formatVND(r.refundAmount)}</b> {tr('returns.duoc_chuyen_ve_cho_ban_don')}</>;
      break;
    case 'REJECTED':
      body = r.resolution ? <>{r.disputedBy === 'SHOP' ? tr('returns.san_da_xem_xet_va_chap') : tr('returns.san_da_xem_xet_va_giu')}</> : <>{tr('returns.neu_khong_dong_y_voi_ly')} <b>{tr('returns.khieu_nai_len_san_2')}</b> {tr('returns.de_san_phan_xu')}</>;
      break;
    case 'DISPUTED':
      body = r.disputedBy === 'SHOP'
        ? <>{tr('returns.shop_da_chuyen_yeu_cau_len')}</>
        : <>{tr('returns.san_dang_xem_xet_yeu_cau')}</>;
      break;
  }
  if (!body) return null;
  return (
    <div className="mt-2 rounded-md bg-paper-emit/60 p-2.5 text-xs text-ink">
      <div className="mb-1 flex items-center gap-1 font-semibold">
        <ArrowRight size={13} aria-hidden /> {tr('returns.buoc_tiep_theo')}
      </div>
      {body}
    </div>
  );
}

