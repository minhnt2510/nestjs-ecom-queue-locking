import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useSellerOrderControllerFindOneManage, useSellerShipmentControllerFind } from '../../../api/hooks';
import type { SellerOrderControllerFindOneManage200 } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { formatDateTime, formatVND, orderStatusClass, orderStatusLabel } from '../../../shared/lib/format';
import { AdminShipmentDetails } from './AdminShipmentDetails';

export type AdminOrder = SellerOrderControllerFindOneManage200;
export type AdminOrderActionStatus = 'PENDING_PICKUP' | 'PENDING_DELIVERY' | 'DELIVERED' | 'RETURNED' | 'CANCELLED';
export type AdminOrderAction = { status: AdminOrderActionStatus; label: string; dangerous?: boolean };

const ADMIN_ORDER_ACTIONS: Record<string, AdminOrderAction[]> = {
  PENDING_CONFIRMATION: [{ status: 'PENDING_PICKUP', label: 'Xác nhận đơn' }, { status: 'CANCELLED', label: 'Hủy đơn', dangerous: true }],
  PENDING_PICKUP: [{ status: 'PENDING_DELIVERY', label: 'Bàn giao vận chuyển' }, { status: 'CANCELLED', label: 'Hủy đơn', dangerous: true }],
  PENDING_DELIVERY: [{ status: 'DELIVERED', label: 'Xác nhận đã giao' }, { status: 'RETURNED', label: 'Nhận trả hàng', dangerous: true }],
  DELIVERED: [{ status: 'RETURNED', label: 'Nhận trả hàng', dangerous: true }],
};

function adminPaymentMethodLabel(method?: string) {
  if (method === 'COD') return 'COD';
  if (method === 'VNPAY') return 'VNPAY';
  if (method === 'VIETQR') return 'VietQR';
  return method || 'Chưa có dữ liệu';
}

const ACTOR_LABELS: Record<string, string> = {
  BUYER: 'Người mua', SELLER: 'Người bán', SYSTEMADMIN: 'Quản trị viên',
  ADMIN: 'Quản trị viên', SYSTEM: 'Hệ thống', COURIER: 'Đơn vị vận chuyển',
};

const MONEY_COMPONENTS = [
  { key: 'itemsSubtotal', label: 'Tiền hàng trước ưu đãi', discount: false },
  { key: 'productDiscount', label: 'Giảm giá sản phẩm', discount: true },
  { key: 'comboDiscount', label: 'Giảm combo', discount: true },
  { key: 'voucherDiscount', label: 'Giảm voucher', discount: true },
  { key: 'shippingFee', label: 'Phí vận chuyển', discount: false },
  { key: 'shippingDiscount', label: 'Giảm phí vận chuyển', discount: true },
] as const;

function storedMoney(value: number | undefined, discount = false) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Chưa có dữ liệu';
  return (discount && value > 0 ? '−' : '') + formatVND(value);
}

export function AdminOrderDetails({ id, onBack, onAction, busy }: {
  id: number;
  onBack: () => void;
  onAction: (order: AdminOrder, action: AdminOrderAction) => void;
  busy: boolean;
}) {
  const query = useSellerOrderControllerFindOneManage(id, { query: { select: (response) => response.data, retry: false } });
  const order = query.data;
  const shipmentQuery = useSellerShipmentControllerFind(id, { query: {
    select: (response) => response.data, enabled: Boolean(order), retry: false,
  } });
  const shipment = shipmentQuery.data;
  const carrierActive = shipment?.provider === 'SIM' && shipment.status !== 'CANCELLED';
  const actions = (ADMIN_ORDER_ACTIONS[order?.status ?? ''] ?? []).filter((action) => {
    if (carrierActive && (action.status === 'PENDING_DELIVERY' || action.status === 'DELIVERED')) return false;
    return !(action.status === 'CANCELLED' && shipment && ['PICKING', 'IN_TRANSIT', 'RETURNING'].includes(shipment.status));
  });
  const itemValue = order?.snapshots.reduce((sum, item) => sum + item.price * item.quantity, 0) ?? 0;

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="ghost" onClick={onBack}><ArrowLeft size={15} aria-hidden /> Danh sách đơn</Button>
      <Button variant="ghost" loading={query.isFetching || shipmentQuery.isFetching} onClick={() => {
        void query.refetch();
        if (order) void shipmentQuery.refetch();
      }}><RefreshCw size={15} aria-hidden /> Làm mới đơn</Button>
    </div>
    <h1 className="page-title">Chi tiết đơn #{id}</h1>
    {query.isPending ? <p role="status" className="rounded-lg bg-white p-8 text-ink-soft">Đang tải chi tiết đơn…</p>
      : query.isError ? <div role="alert" className="rounded-lg border border-red-200 bg-white p-6">
        <p className="text-error">Không tải được đơn #{id}. {errorMessage(query.error)}</p>
        <p className="mt-2 text-sm text-ink-soft">Đơn có thể đã bị xóa hoặc tài khoản không có quyền xem.</p>
        <Button variant="ghost" className="mt-3" onClick={() => void query.refetch()}>Thử lại</Button>
      </div> : order ? <>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <h2 className="font-semibold">Thông tin đơn</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="text-ink-soft">Trạng thái giao nhận</dt><dd className="mt-1"><span className={clsx('badge', orderStatusClass(order.status))}>{orderStatusLabel(order.status)}</span></dd></div>
              <div><dt className="text-ink-soft">Phương thức thanh toán</dt><dd>{adminPaymentMethodLabel(order.paymentMethod)}</dd></div>
              <div><dt className="text-ink-soft">Shop</dt><dd>{order.createdBy ? <Link className="text-accent underline" to={`/admin/shops?q=${order.createdBy.id}`}>{order.createdBy.shopName || `Shop #${order.createdBy.id}`}</Link> : 'Chưa xác định từ dữ liệu đơn'}</dd></div>
              <div><dt className="text-ink-soft">Đặt lúc</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
              <div><dt className="text-ink-soft">Cập nhật gần nhất</dt><dd>{formatDateTime(order.updatedAt)}</dd></div>
              {order.voucherCode && <div><dt className="text-ink-soft">Mã ưu đãi</dt><dd className="mt-1 flex flex-wrap gap-2">{order.voucherCode.split(',').map((code, index) => <span key={index} className="max-w-full break-words rounded bg-paper-emit px-2 py-1">{code.trim()}</span>)}</dd></div>}
            </dl>
          </section>
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <h2 className="font-semibold">Người mua và giao nhận</h2>
            <dl className="mt-4 space-y-3 break-words text-sm">
              <div><dt className="text-ink-soft">Người mua</dt><dd>{order.user ? <Link className="text-accent underline" to={`/admin/users?q=${encodeURIComponent(order.user.email)}`}>{order.user.name}</Link> : `Người mua #${order.userId}`}</dd></div>
              <div><dt className="text-ink-soft">Người nhận</dt><dd>{order.shippingName || 'Chưa có dữ liệu'}</dd></div>
              <div><dt className="text-ink-soft">Điện thoại nhận hàng</dt><dd>{order.shippingPhone || 'Chưa có dữ liệu'}</dd></div>
              <div><dt className="text-ink-soft">Địa chỉ nhận hàng</dt><dd>{order.shippingAddress || 'Chưa có dữ liệu'}</dd></div>
              {order.sellerNote && <div><dt className="text-ink-soft">Ghi chú của shop</dt><dd className="whitespace-pre-wrap">{order.sellerNote}</dd></div>}
            </dl>
          </section>
        </div>

        <AdminShipmentDetails shipment={shipment} loading={shipmentQuery.isPending} fetching={shipmentQuery.isFetching}
          error={shipmentQuery.error} onRefresh={() => void shipmentQuery.refetch()} />

        <section className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
          <h2 className="px-5 pt-5 font-semibold">Sản phẩm trong đơn</h2>
          <div className="relative mt-3 overflow-x-auto">
            <table className="tbl w-full min-w-[540px]"><caption className="sr-only">Giá và sản phẩm được lưu tại thời điểm đặt hàng</caption>
              <thead><tr><th>Sản phẩm / phân loại</th><th>Đơn giá sau ưu đãi</th><th>Số lượng</th><th>Thành tiền</th></tr></thead>
              <tbody>{order.snapshots.map((item) => <tr key={item.id}>
                <td><p className="font-medium">{item.productName}</p><p className="text-xs text-ink-soft">{item.skuValue || 'Không phân loại'} · SKU #{item.skuId}</p></td>
                <td className="tnum">{formatVND(item.price)}</td><td>{item.quantity}</td><td className="tnum font-semibold">{formatVND(item.price * item.quantity)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="border-t border-line p-5 text-sm"><p className="flex flex-wrap justify-between gap-2 font-semibold"><span>Tiền hàng sau ưu đãi</span><span className="tnum">{formatVND(itemValue)}</span></p>
            <p className="mt-2 text-ink-soft">Theo giá lưu lúc đặt hàng, không trừ ưu đãi lần nữa.</p>
          </div>
        </section>

        <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
          <h2 className="font-semibold">Chi tiết giá trị đơn</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {MONEY_COMPONENTS.map(({ key, label, discount }) => <div key={key} className="flex justify-between gap-4">
              <dt className="text-ink-soft">{label}</dt><dd className="tnum text-right">{storedMoney(order[key], discount)}</dd>
            </div>)}
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-base font-semibold">
              <dt>Tổng tiền đơn hàng</dt><dd className="tnum text-right">{storedMoney(order.totalAmount)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-ink-soft">Số tiền được lưu khi đặt hàng; không phải xác nhận sàn đã thu tiền hoặc đã đối soát.</p>
        </section>

        <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
          <h2 className="font-semibold">Xử lý đơn hàng</h2>
          <p className="mt-2 text-sm text-ink-soft">Thao tác được ghi vào lịch sử. Chỉ cập nhật khi đã kiểm tra thông tin giao nhận thực tế.</p>
          {carrierActive && <p className="mt-2 text-sm text-ink-soft">Tiến trình giao hàng được cập nhật theo hành trình vận đơn, không xác nhận giao hàng bằng tay.</p>}
          <div className="mt-4 flex flex-wrap gap-2">{actions.map((action) => <Button
            key={action.status} variant={action.dangerous ? 'ghost' : 'primary'} className={action.dangerous ? 'text-error' : ''}
            disabled={busy || query.isFetching || shipmentQuery.isPending || shipmentQuery.isError} onClick={() => onAction(order, action)}>{action.label}</Button>)}</div>
          {!actions.length && <p className="mt-3 text-sm text-ink-soft">Không có thao tác chuyển trạng thái cho đơn này.</p>}
        </section>

        <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
          <h2 className="font-semibold">Lịch sử đơn hàng</h2>
          {order.history?.length ? <ol className="mt-4 space-y-4">{order.history.map((event) => <li key={event.id} className="border-l-2 border-line pl-4 text-sm">
            <p className="font-medium">{event.oldStatus ? `${orderStatusLabel(event.oldStatus)} → ` : ''}{orderStatusLabel(event.newStatus)}</p>
            <p className="mt-1 text-xs text-ink-soft">{formatDateTime(event.createdAt)} · {ACTOR_LABELS[event.actorType] ?? event.actorType}{event.actorId != null ? ` #${event.actorId}` : ''}</p>
            {event.reason && <p className="mt-2 whitespace-pre-wrap break-words">Lý do: {event.reason}</p>}
            {event.note && event.note !== event.reason && <p className="mt-1 whitespace-pre-wrap break-words">Ghi chú: {event.note}</p>}
          </li>)}</ol> : <p className="mt-3 text-sm text-ink-soft">Chưa có lịch sử được ghi nhận.</p>}
        </section>
      </> : null}
  </section>;
}
