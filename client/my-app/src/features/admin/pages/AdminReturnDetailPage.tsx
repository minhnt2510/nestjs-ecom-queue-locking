import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AlertTriangle, ArrowLeft, Check, MessageCircle, Store, Truck, User, X } from 'lucide-react';
import { manageReturnsControllerCaseFile } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { LoadingSpinner } from '../../../shared/ui/LoadingSpinner';
import { EvidenceGallery } from '../../returns/components/EvidenceGallery';
import { AiDisputeReview } from '../../returns/components/AiDisputeReview';
import { isNoGoodsReason, RETURN_REASON, RETURN_STATUS, SHOP_RESPONSE_HOURS } from '../../returns/lib/returnLabels';
import { formatDateTime, formatVND, orderStatusLabel, shipmentStatusLabel } from '../../../shared/lib/format';
import { mediaSrc } from '../../../shared/lib/media';
import { ResolveDialog } from './AdminReturnsPage';

const PAYMENT_LABEL: Record<string, string> = { COD: 'Thanh toán khi nhận (COD)', VNPAY: 'VNPAY' };

function Card({ title, icon, children, className }: { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-lg bg-white p-5 shadow-[var(--shadow-card)]', className)}>
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ink">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="shrink-0 text-ink-soft">{label}</span>
      <span className="text-right text-ink">{children}</span>
    </div>
  );
}

function Statement({ who, tone, children }: { who: string; tone: 'buyer' | 'shop' | 'dispute' | 'resolution'; children: ReactNode }) {
  const cls = {
    buyer: 'border-blue-200 bg-blue-50/60',
    shop: 'border-amber-200 bg-amber-50/60',
    dispute: 'border-orange-200 bg-orange-50/60',
    resolution: 'border-emerald-200 bg-emerald-50/60',
  }[tone];
  return (
    <div className={clsx('rounded-md border p-3', cls)}>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{who}</div>
      <div className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink">{children}</div>
    </div>
  );
}

type Msg = { id: number; senderId: number; content: string; attachment: { imageUrl?: string } | null; createdAt: string };

function MessageList({ messages, buyerId, buyerName, shopName }: { messages: Msg[]; buyerId: number; buyerName: string; shopName: string }) {
  return (
    <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-md bg-paper p-3">
      {messages.map((m) => {
        const fromBuyer = m.senderId === buyerId;
        return (
          <div key={m.id} className={clsx('flex', fromBuyer ? 'justify-start' : 'justify-end')}>
            <div className={clsx('max-w-[80%] rounded-lg px-3 py-2 text-sm', fromBuyer ? 'bg-white text-ink shadow-xs' : 'bg-accent text-white')}>
              <div className={clsx('mb-0.5 text-[11px] font-semibold', fromBuyer ? 'text-ink-soft' : 'text-white/80')}>
                {fromBuyer ? buyerName : shopName} · {formatDateTime(m.createdAt)}
              </div>
              {m.attachment?.imageUrl && <img src={mediaSrc(m.attachment.imageUrl)} alt="" className="mb-1 max-h-40 rounded" />}
              {m.content && <div className="whitespace-pre-line">{m.content}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Admin: hồ sơ phân xử một yêu cầu trả hàng — đủ thông tin để kết luận mà không phải mở nhiều trang. */
export function AdminReturnDetailPage() {
  const { id } = useParams<{ id: string }>();
  const returnId = Number(id);
  const q = useQuery({
    queryKey: ['/manage/returns', returnId, 'case'],
    queryFn: () => manageReturnsControllerCaseFile(returnId).then((r) => r.data),
    enabled: Number.isInteger(returnId) && returnId > 0,
  });
  const [dialog, setDialog] = useState<'APPROVE_RETURN' | 'REJECT' | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);

  if (q.isPending) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner />
      </div>
    );
  }
  if (!q.data) return <p className="rounded-lg bg-white p-10 text-sm text-ink-soft">Không tìm thấy yêu cầu trả hàng.</p>;

  const { ret: r, order, buyer, shop, messages, earlierMessages } = q.data;
  const st = RETURN_STATUS[r.status] ?? { text: r.status, cls: '' };
  const responseDue = new Date(new Date(r.createdAt).getTime() + SHOP_RESPONSE_HOURS * 3_600_000);
  const shopLate = r.status === 'REQUESTED' && Date.now() > responseDue.getTime();
  const buyerReturnRate = buyer.orders ? buyer.returns.total / buyer.orders : 0;

  const timeline: Array<{ at: string | null; label: string; warn?: boolean }> = [
    { at: order.createdAt, label: 'Người mua đặt đơn' },
    { at: order.deliveredAt, label: 'Giao hàng thành công' },
    { at: r.createdAt, label: 'Người mua gửi yêu cầu trả hàng' },
    { at: responseDue.toISOString(), label: `Hạn shop phản hồi (${SHOP_RESPONSE_HOURS} giờ)${shopLate ? ' — shop đã quá hạn' : ''}`, warn: shopLate },
    { at: r.refundedAt, label: 'Ghi nhận hoàn tiền' },
  ];

  return (
    <div className="space-y-5">
      <Link to="/admin/returns" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> Khiếu nại trả hàng
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-ink">Yêu cầu trả hàng #{r.id}</h1>
            <span className={clsx('rounded-full px-3 py-1 text-sm font-semibold', st.cls)}>{st.text}</span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            Đơn #{order.id} · {buyer.name} khiếu nại {shop.name} · gửi lúc {formatDateTime(r.createdAt)}
          </p>
          <p className="tnum mt-3 text-lg text-ink">
            Số tiền tranh chấp: <b className="text-accent">{formatVND(r.refundAmount)}</b>
            <span className="text-sm text-ink-soft"> {isNoGoodsReason(r.reason) ? '(chưa nhận được hàng, gồm phí ship)' : '(không gồm phí ship)'}</span>
          </p>
        </div>
        {r.status === 'DISPUTED' && (
          <div className="flex flex-col gap-2">
            <Button className="inline-flex items-center gap-1.5" onClick={() => setDialog('APPROVE_RETURN')}>
              <Check size={16} /> {isNoGoodsReason(r.reason) ? 'Chấp nhận, hoàn tiền' : 'Chấp nhận cho trả hàng'}
            </Button>
            <Button variant="ghost" className="inline-flex items-center gap-1.5" onClick={() => setDialog('REJECT')}>
              <X size={16} /> Giữ quyết định từ chối
            </Button>
          </div>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <AiDisputeReview returnId={r.id} />
          <Card title="Nội dung tranh chấp">
            <div className="space-y-3">
              <Statement who={`Người mua yêu cầu · ${RETURN_REASON[r.reason] ?? r.reason}`} tone="buyer">
                {r.note || <span className="text-ink-soft">(không ghi mô tả)</span>}
              </Statement>
              <Statement who="Shop phản hồi" tone="shop">
                {r.status === 'REQUESTED'
                  ? (shopLate ? <span className="text-ink-soft">Shop không phản hồi trong {SHOP_RESPONSE_HOURS} giờ.</span> : <span className="text-ink-soft">(chưa phản hồi)</span>)
                  : r.returnTrackingCode
                    ? 'Shop đồng ý cho trả hàng.'
                    : 'Shop từ chối (lý do đã gửi người mua qua thông báo).'}
              </Statement>
              {r.disputeNote && r.disputedBy !== 'SHOP' && (
                <Statement who="Người mua khiếu nại lên sàn" tone="dispute">
                  {r.disputeNote}
                </Statement>
              )}
              {r.disputeNote && r.disputedBy === 'SHOP' && (
                <Statement
                  who={`Shop khiếu nại lên sàn${r.disputedFrom === 'SHIPPING_BACK' ? ' · sau khi hàng trả gửi về' : r.disputedFrom === 'REQUESTED' ? ' · khi nhận yêu cầu' : ''}`}
                  tone="dispute"
                >
                  {r.disputeNote}
                </Statement>
              )}
              {r.resolution && (
                <Statement who="Kết luận của sàn" tone="resolution">
                  {r.resolution}
                </Statement>
              )}
            </div>
          </Card>

          <Card title={`Minh chứng của người mua (${r.images.length})`}>
            {r.images.length ? <EvidenceGallery items={r.images} size={168} /> : <p className="text-sm text-ink-soft">Không có ảnh/video.</p>}
            {r.images.length > 0 && <p className="mt-2 text-xs text-ink-soft">Bấm vào ảnh/video để xem bản đầy đủ.</p>}
          </Card>

          <Card title="Sản phẩm yêu cầu trả">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-soft">
                <tr>
                  <th className="pb-2 font-medium">Sản phẩm</th>
                  <th className="pb-2 text-right font-medium">Đơn giá</th>
                  <th className="pb-2 text-right font-medium">SL</th>
                  <th className="pb-2 text-right font-medium">Hoàn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-emit">
                {r.items.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2.5">
                      <div className="flex items-center gap-3">
                        {i.image ? (
                          <img src={i.image} alt="" className="h-14 w-14 rounded border border-line object-cover" />
                        ) : (
                          <div className="h-14 w-14 rounded bg-paper-emit" />
                        )}
                        <div>
                          <div className="font-medium text-ink">{i.productName}</div>
                          {i.skuValue && <div className="text-xs text-ink-soft">{i.skuValue}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="tnum py-2.5 text-right">{formatVND(i.unitPrice ?? 0)}</td>
                    <td className="tnum py-2.5 text-right">×{i.quantity}</td>
                    <td className="tnum py-2.5 text-right font-semibold">{formatVND(i.refund)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card title={`Tin nhắn trong thời gian xử lý yêu cầu (${messages.length})`} icon={<MessageCircle size={17} />}>
            <p className="-mt-1 mb-3 text-xs text-ink-soft">
              Từ lúc gửi yêu cầu ({formatDateTime(q.data.messagesFrom)}) đến {q.data.messagesTo ? `khi kết thúc (${formatDateTime(q.data.messagesTo)})` : 'hiện tại'}.
              Người mua và shop dùng chung một hội thoại, nên tin của các đơn khác không được tính vào đây.
            </p>
            {messages.length === 0 ? (
              <p className="text-sm text-ink-soft">Hai bên không trao đổi qua chat trong thời gian này.</p>
            ) : (
              <MessageList messages={messages} buyerId={buyer.id} buyerName={buyer.name} shopName={shop.name} />
            )}
            {earlierMessages.length > 0 && (
              <div className="mt-3 border-t border-paper-emit pt-3">
                <button type="button" className="text-xs font-semibold text-ink-soft hover:text-ink" onClick={() => setShowEarlier((v) => !v)}>
                  {showEarlier ? '▾' : '▸'} Tin nhắn trước khi gửi yêu cầu ({earlierMessages.length}) — có thể thuộc đơn khác
                </button>
                {showEarlier && (
                  <div className="mt-2 opacity-70">
                    <MessageList messages={earlierMessages} buyerId={buyer.id} buyerName={buyer.name} shopName={shop.name} />
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card title="Mốc thời gian">
            <ol className="relative ml-1 border-l border-line pl-4">
              {timeline.map((t) => (
                <li key={t.label} className="mb-3 last:mb-0">
                  <span className={clsx('absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full', !t.at ? 'bg-line' : t.warn ? 'bg-error' : 'bg-accent')} />
                  <div className={clsx('text-sm', t.at ? 'text-ink' : 'text-ink-soft', t.warn && 'font-semibold text-error')}>{t.label}</div>
                  <div className="tnum text-xs text-ink-soft">{t.at ? formatDateTime(t.at) : '—'}</div>
                </li>
              ))}
            </ol>
          </Card>

          <Card title={`Đơn hàng #${order.id}`}>
            <Row label="Trạng thái">{orderStatusLabel(order.status)}</Row>
            <Row label="Thanh toán">{PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}</Row>
            <Row label="Tiền hàng">{formatVND(order.subtotal)}</Row>
            {order.discount > 0 && <Row label="Giảm giá">−{formatVND(order.discount)}</Row>}
            <Row label="Phí vận chuyển">{formatVND(order.shippingFee)}</Row>
            <Row label="Tổng đã trả">
              <b>{formatVND(order.total)}</b>
            </Row>
            <div className="mt-2 border-t border-paper-emit pt-2">
              <Row label="Người nhận">{order.shippingName ?? '—'}</Row>
              <Row label="Điện thoại">{order.shippingPhone ?? '—'}</Row>
              <Row label="Địa chỉ">{order.shippingAddress ?? '—'}</Row>
            </div>
          </Card>

          {order.shipment && (
            <Card title="Vận đơn giao hàng" icon={<Truck size={17} />}>
              <Row label="Mã vận đơn">
                <span className="tnum">{order.shipment.trackingCode ?? '—'}</span>
              </Row>
              <Row label="Trạng thái">{shipmentStatusLabel(order.shipment.status)}</Row>
              {order.shipment.events.length > 0 && (
                <ul className="mt-2 space-y-1.5 border-t border-paper-emit pt-2">
                  {order.shipment.events.map((e, i) => (
                    <li key={i} className="text-xs">
                      <span className="font-medium text-ink">{shipmentStatusLabel(e.status)}</span>
                      <span className="text-ink-soft"> · {formatDateTime(e.occurredAt)}</span>
                      {e.note && <div className="text-ink-soft">{e.note}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card title="Người mua" icon={<User size={17} />}>
            <Row label="Tên">{buyer.name}</Row>
            <Row label="Email">{buyer.email}</Row>
            <Row label="Điện thoại">{buyer.phone || '—'}</Row>
            <Row label="Thành viên từ">{formatDateTime(buyer.createdAt)}</Row>
            <div className="mt-2 border-t border-paper-emit pt-2">
              <Row label="Tổng đơn đã đặt">{buyer.orders}</Row>
              <Row label="Yêu cầu trả hàng">{buyer.returns.total}</Row>
              <Row label="Đã được hoàn">{buyer.returns.refunded}</Row>
              <Row label="Đang khiếu nại">{buyer.returns.disputed}</Row>
            </div>
            {buyer.orders >= 3 && buyerReturnRate >= 0.3 && (
              <p className="mt-2 flex items-start gap-1.5 rounded-md bg-amber-50 p-2 text-xs text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                Tỉ lệ trả hàng cao ({Math.round(buyerReturnRate * 100)}% số đơn) — nên xem kỹ minh chứng.
              </p>
            )}
          </Card>

          <Card title="Shop" icon={<Store size={17} />}>
            <Row label="Tên shop">{shop.name}</Row>
            <Row label="Email">{shop.email}</Row>
            <Row label="Điện thoại">{shop.phone || '—'}</Row>
            <div className="mt-2 border-t border-paper-emit pt-2">
              <Row label="Yêu cầu trả hàng đã nhận">{shop.returns.total}</Row>
              <Row label="Số lần từ chối">{shop.returns.rejected}</Row>
              <Row label="Đang bị khiếu nại">{shop.returns.disputed}</Row>
            </div>
          </Card>
        </div>
      </div>

      {dialog && <ResolveDialog item={r} decision={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
