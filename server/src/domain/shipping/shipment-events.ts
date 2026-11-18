import type {
  Prisma,
  ShipmentStatus,
} from '../../../generated/prisma/client.js';

/** Một mốc hành trình vận đơn, lưu trong cột JSON `Order.shipmentEvents` (sắp theo occurredAt tăng dần). */
export interface ShipmentEventEntry {
  id: number;
  eventKey: string;
  status: ShipmentStatus;
  note: string | null;
  occurredAt: string;
}

/** Đọc cột `Order.shipmentEvents` thành mảng mốc hành trình. */
export function shipmentEvents(
  json: Prisma.JsonValue | null | undefined,
): ShipmentEventEntry[] {
  return Array.isArray(json) ? (json as unknown as ShipmentEventEntry[]) : [];
}

/**
 * Thêm một mốc vào vận đơn trong một câu UPDATE (khóa dòng), giữ mảng sắp theo thời gian.
 * `eventKey` đã có thì bỏ qua: webhook gửi lặp không xử lý hai lần. Trả về true nếu đã thêm.
 */
export async function appendShipmentEvent(
  tx: Prisma.TransactionClient,
  orderId: number,
  e: {
    eventKey: string;
    status: ShipmentStatus;
    note: string | null;
    occurredAt: Date;
  },
): Promise<boolean> {
  const entry = JSON.stringify({
    eventKey: e.eventKey,
    status: e.status,
    note: e.note,
    occurredAt: e.occurredAt.toISOString(),
  });
  const changed = await tx.$executeRaw`
    UPDATE "Order" s
       SET "shipmentEvents" = (
             SELECT jsonb_agg(x ORDER BY x->>'occurredAt', (x->>'id')::int)
               FROM jsonb_array_elements(
                      s."shipmentEvents" || jsonb_build_array(${entry}::jsonb || jsonb_build_object('id', jsonb_array_length(s."shipmentEvents") + 1))
                    ) x
           ),
           "updatedAt" = (now() AT TIME ZONE 'UTC')
     WHERE s."id" = ${orderId}
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(s."shipmentEvents") y WHERE y->>'eventKey' = ${e.eventKey})`;
  return changed === 1;
}

/** Các cột vận đơn trên Order (đọc cùng nhau để dựng `shipmentOf`). */
export const ORDER_SHIPMENT_SELECT = {
  id: true,
  sellerId: true,
  carrier: true,
  trackingCode: true,
  shipmentStatus: true,
  shipmentEvents: true,
  shippingFee: true,
  shippingProvinceCode: true,
  paymentMethod: true,
  total: true,
  createdAt: true,
  updatedAt: true,
} as const;

type OrderShipmentCols = {
  id: number;
  carrier:
    import('../../../generated/prisma/client.js').ShippingProviderCode | null;
  trackingCode: string | null;
  shipmentStatus: ShipmentStatus | null;
  shipmentEvents: Prisma.JsonValue;
  shippingFee: number;
  shippingProvinceCode: string | null;
  paymentMethod: string;
  total: number;
  createdAt: Date;
  updatedAt: Date;
};

/** Vận đơn của đơn (null nếu chưa tạo) — hình dạng như bảng Shipment cũ để API/giao diện dùng tiếp. */
export function shipmentOf(
  o: OrderShipmentCols,
  fromProvinceCode?: string | null,
) {
  if (!o.shipmentStatus || !o.carrier) return null;
  return {
    id: o.id,
    orderId: o.id,
    provider: o.carrier,
    trackingCode: o.trackingCode,
    status: o.shipmentStatus,
    fee: o.shippingFee,
    codAmount: o.paymentMethod === 'COD' ? o.total : 0,
    fromProvinceCode: fromProvinceCode ?? null,
    toProvinceCode: o.shippingProvinceCode,
    events: shipmentEvents(o.shipmentEvents),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
