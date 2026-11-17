import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const SHIPMENT_STATUSES = [
  'CREATED',
  'PICKING',
  'IN_TRANSIT',
  'DELIVERED',
  'FAILED',
  'RETURNING',
  'RETURNED',
  'CANCELLED',
] as const;
export type ShipmentStatusValue = (typeof SHIPMENT_STATUSES)[number];

const areaSchema = z.object({
  code: z.string(),
  name: z.string(),
  region: z.enum(['NORTH', 'CENTRAL', 'SOUTH']),
  isCity: z.boolean(),
  sortOrder: z.number(),
});

/** Webhook của hãng mô phỏng: một mốc hành trình. `eventKey` duy nhất theo vận đơn (gửi lặp không xử lý lại). */
const carrierEventSchema = z
  .object({
    trackingCode: z.string().min(4).max(40),
    status: z.enum(SHIPMENT_STATUSES),
    eventKey: z.string().min(1).max(80),
    occurredAt: z.coerce.date().optional(),
    note: z.string().max(300).optional(),
  })
  .strict();

/** Shop bấm mô phỏng một mốc hành trình (chỉ môi trường phát triển/demo). */
const simulateEventSchema = z
  .object({
    status: z.enum([
      'PICKING',
      'IN_TRANSIT',
      'DELIVERED',
      'FAILED',
      'RETURNING',
      'RETURNED',
    ]),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

const shipmentEventResponseSchema = z.object({
  id: z.number(),
  eventKey: z.string(),
  status: z.enum(SHIPMENT_STATUSES),
  note: z.string().nullable(),
  occurredAt: z.coerce.string(),
});

const shipmentResponseSchema = z.object({
  id: z.number(),
  orderId: z.number(),
  shopId: z.number(),
  provider: z.enum(['SELF', 'SIM']),
  trackingCode: z.string().nullable(),
  status: z.enum(SHIPMENT_STATUSES),
  fee: z.number(),
  codAmount: z.number(),
  weightGram: z.number(),
  fromProvinceCode: z.string().nullable(),
  toProvinceCode: z.string().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  events: z.array(shipmentEventResponseSchema),
});

const carrierEventResultSchema = z.object({
  duplicate: z.boolean(),
  status: z.enum(SHIPMENT_STATUSES),
});

export class AreaDto extends createZodDto(areaSchema) {}
export class CarrierEventDto extends createZodDto(carrierEventSchema) {}
export class SimulateShipmentEventDto extends createZodDto(
  simulateEventSchema,
) {}
export class ShipmentResponseDto extends createZodDto(shipmentResponseSchema) {}
export class CarrierEventResultDto extends createZodDto(
  carrierEventResultSchema,
) {}
