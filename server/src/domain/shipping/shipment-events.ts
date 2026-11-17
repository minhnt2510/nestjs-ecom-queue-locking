import type {
  Prisma,
  ShipmentStatus,
} from '../../../generated/prisma/client.js';

/** Một mốc hành trình vận đơn, lưu trong cột JSON `Shipment.events` (sắp theo occurredAt tăng dần). */
export interface ShipmentEventEntry {
  id: number;
  eventKey: string;
  status: ShipmentStatus;
  note: string | null;
  occurredAt: string;
}

/** Đọc cột `Shipment.events` thành mảng mốc hành trình. */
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
  shipmentId: number,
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
    UPDATE "Shipment" s
       SET "events" = (
             SELECT jsonb_agg(x ORDER BY x->>'occurredAt', (x->>'id')::int)
               FROM jsonb_array_elements(
                      s."events" || jsonb_build_array(${entry}::jsonb || jsonb_build_object('id', jsonb_array_length(s."events") + 1))
                    ) x
           )
     WHERE s."id" = ${shipmentId}
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(s."events") y WHERE y->>'eventKey' = ${e.eventKey})`;
  return changed === 1;
}
