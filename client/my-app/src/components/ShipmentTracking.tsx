import clsx from 'clsx';
import { Truck } from 'lucide-react';
import { formatDateTime, shipmentStatusLabel } from '../lib/format';
import { ShipmentMap } from './ShipmentMap';

export interface ShipmentEventView {
  id: number;
  status: string;
  note: string | null;
  occurredAt: string;
}

export interface ShipmentView {
  provider: 'SELF' | 'SIM';
  trackingCode: string | null;
  status: string;
  events: ShipmentEventView[];
}

export interface ShipmentTrackingProps {
  shipment: ShipmentView;
  shippingAddress?: string | null;
  shopName?: string | null;
  shopLocation?: string | null;
}

/** GĐ3: hành trình vận đơn trực quan với Google Maps và Timeline sự kiện */
export function ShipmentTracking({
  shipment,
  shippingAddress,
  shopName,
  shopLocation,
}: ShipmentTrackingProps) {
  const events = [...shipment.events].reverse();
  return (
    <div className="space-y-4">
      {/* Live Google Maps Tracking */}
      <ShipmentMap
        shippingAddress={shippingAddress}
        shopName={shopName}
        shopLocation={shopLocation}
        status={shipment.status}
        trackingCode={shipment.trackingCode}
      />

      <div className="flex flex-wrap items-center gap-2 text-sm pt-2">
        <Truck size={16} className="text-primary" aria-hidden />
        <span className="font-semibold">{shipmentStatusLabel(shipment.status)}</span>
        {shipment.trackingCode ? (
          <span className="rounded bg-line px-2 py-0.5 font-mono text-xs">{shipment.trackingCode}</span>
        ) : (
          <span className="text-xs text-ink-soft">Đang lấy mã vận đơn…</span>
        )}
      </div>
      {events.length > 0 && (
        <ol className="relative ml-2 border-l border-line">
          {events.map((e, i) => (
            <li key={e.id} className="mb-3 ml-4 last:mb-0">
              <span
                className={clsx(
                  'absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 border-white',
                  i === 0 ? (e.status === 'FAILED' ? 'bg-error' : 'bg-success') : 'bg-line',
                )}
              />
              <p className={clsx('text-sm', i === 0 ? 'font-semibold text-ink' : 'text-ink-soft')}>
                {e.note || shipmentStatusLabel(e.status)}
              </p>
              <time className="text-xs text-ink-soft">{formatDateTime(e.occurredAt)}</time>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
