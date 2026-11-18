import type { ShipmentView } from '@/features/orders/components/shipment/ShipmentTracking';

/** Cột vận chuyển nằm trên đơn (v2 gộp Shipment vào Order). */
export interface OrderShipmentCols {
  carrier: 'SELF' | 'SIM' | null;
  trackingCode: string | null;
  shipmentStatus: string | null;
  shipmentEvents: ReadonlyArray<{ id: number; status: string; note: string | null; occurredAt: string }>;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  shippingProvinceCode: string | null;
}

export type OrderShipment = ShipmentView & {
  fee: number;
  codAmount: number;
  toProvinceCode: string | null;
};

/** Vận đơn của đơn theo dạng các component vận chuyển dùng (null nếu chưa tạo). */
export function shipmentOf(o: OrderShipmentCols): OrderShipment | null {
  if (!o.carrier || !o.shipmentStatus) return null;
  return {
    provider: o.carrier,
    trackingCode: o.trackingCode,
    status: o.shipmentStatus,
    events: [...o.shipmentEvents],
    fee: o.shippingFee,
    codAmount: o.paymentMethod === 'COD' ? o.total : 0,
    toProvinceCode: o.shippingProvinceCode,
  };
}
