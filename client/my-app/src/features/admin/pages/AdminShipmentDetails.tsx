import type { SellerShipmentControllerFind200 } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { formatDateTime, formatVND, shipmentStatusLabel } from '../../../shared/lib/format';

export function AdminShipmentDetails({ shipment, loading, fetching, error, onRefresh }: {
  shipment: SellerShipmentControllerFind200 | undefined;
  loading: boolean;
  fetching: boolean;
  error: unknown;
  onRefresh: () => void;
}) {
  const events = [...(shipment?.events ?? [])].sort((a, b) =>
    new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime() || b.id - a.id);

  return <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]" aria-labelledby="admin-shipment-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="admin-shipment-heading" className="font-semibold">Vận chuyển</h2>
      <Button variant="ghost" className="btn--sm" loading={fetching} onClick={onRefresh}>Làm mới vận đơn</Button>
    </div>
    {loading ? <p role="status" className="mt-4 text-sm text-ink-soft">Đang tải vận đơn…</p>
      : error ? <p role="alert" className="mt-4 text-sm text-error">Không tải được vận đơn. {errorMessage(error)} Vui lòng thử làm mới.</p>
      : !shipment ? <p className="mt-4 text-sm text-ink-soft">Đơn chưa có vận đơn. Chưa có hành trình để hiển thị.</p>
      : <>
        <dl className="mt-4 grid gap-4 break-words text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-ink-soft">Hình thức giao</dt><dd>{shipment.provider === 'SIM' ? 'Đơn vị vận chuyển mô phỏng' : 'Shop tự giao'}</dd></div>
          <div><dt className="text-ink-soft">Mã vận đơn</dt><dd className="font-medium">{shipment.trackingCode || 'Chưa có mã'}</dd></div>
          <div><dt className="text-ink-soft">Trạng thái vận đơn</dt><dd className="font-medium">{shipmentStatusLabel(shipment.status)}</dd></div>
          <div><dt className="text-ink-soft">Khối lượng</dt><dd>{shipment.weightGram} g</dd></div>
          <div><dt className="text-ink-soft">Phí vận chuyển</dt><dd>{formatVND(shipment.fee)}</dd></div>
          <div><dt className="text-ink-soft">Số tiền cần thu hộ</dt><dd>{formatVND(shipment.codAmount)}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-ink-soft">Chỉ theo dõi hành trình đã ghi nhận; trạng thái vận đơn không xác nhận tiền đã được thu hoặc đối soát.</p>
        {shipment.lastError && <p role="alert" className="mt-3 whitespace-pre-wrap break-words text-sm text-error">Thông tin cần kiểm tra: {shipment.lastError}</p>}
        {events.length ? <ol aria-label="Hành trình vận chuyển" className="mt-5 space-y-4">{events.map((event) => <li key={event.id} className="border-l-2 border-line pl-4 text-sm">
          <p className="font-medium">{shipmentStatusLabel(event.status)}</p>
          <time dateTime={event.occurredAt} className="mt-1 block text-xs text-ink-soft">{formatDateTime(event.occurredAt)}</time>
          {event.note && <p className="mt-1 whitespace-pre-wrap break-words">{event.note}</p>}
        </li>)}</ol> : <p className="mt-4 text-sm text-ink-soft">Chưa có mốc hành trình.</p>}
      </>}
  </section>;
}
