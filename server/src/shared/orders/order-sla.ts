/**
 * Hạn xử lý đơn của shop (GĐ4.4). Mặc định của sàn; mỗi shop đặt riêng trong Cài đặt shop
 * (`ShopSetting.confirmHours/handoverHours`, trong khoảng `SLA_LIMITS`).
 * - Xác nhận: trong `confirmHours` kể từ lúc đặt.
 * - Bàn giao cho vận chuyển (sang Đang giao): trong `handoverHours` kể từ lúc xác nhận.
 */
export const ORDER_SLA = {
  confirmHours: 24,
  handoverHours: 48,
  /** Còn ít hơn số giờ này thì đánh dấu "sắp quá hạn". */
  confirmSoonHours: 6,
  handoverSoonHours: 12,
  /**
   * GĐ4.5 (chốt 14/10): chỉ tự hủy đơn đặt từ mốc này trở đi; đơn cũ trong dữ liệu mẫu giữ nguyên.
   */
  autoCancelFrom: new Date('2026-10-14T10:00:00.000Z'),
  autoCancelReason: 'Quá hạn xác nhận: shop không xác nhận đơn trong 24 giờ',
} as const;

const HOUR = 3_600_000;

/** Khoảng shop được tự đặt (giờ). */
export const SLA_LIMITS = {
  confirmHours: { min: 4, max: 72 },
  handoverHours: { min: 12, max: 168 },
} as const;

export interface ShopSla {
  confirmHours: number;
  handoverHours: number;
}

export const DEFAULT_SLA: ShopSla = {
  confirmHours: ORDER_SLA.confirmHours,
  handoverHours: ORDER_SLA.handoverHours,
};

/** Lý do ghi vào lịch sử khi hệ thống tự hủy; chỉ số vận hành nhận diện theo tiền tố. */
export const AUTO_CANCEL_PREFIX = 'Quá hạn xác nhận:';
export function autoCancelReason(confirmHours: number) {
  return `${AUTO_CANCEL_PREFIX} shop không xác nhận đơn trong ${confirmHours} giờ`;
}

/** Còn ít hơn 1/4 thời hạn thì "sắp quá hạn" (24h → 6h, 48h → 12h như mặc định cũ). */
const soonOf = (hours: number) => Math.ceil(hours / 4);

export type SlaState = 'OK' | 'SOON' | 'OVERDUE';
export interface OrderSla {
  kind: 'CONFIRM' | 'HANDOVER';
  deadline: Date;
  state: SlaState;
}

interface SlaOrder {
  status: string;
  createdAt: Date;
  history?: Array<{ newStatus: string; createdAt: Date }>;
}

/** Lần cuối đơn vào trạng thái `status` (theo lịch sử). */
export function enteredAt(order: SlaOrder, status: string): Date | null {
  let at: Date | null = null;
  for (const h of order.history ?? []) {
    if (h.newStatus === status && (!at || h.createdAt > at)) at = h.createdAt;
  }
  return at;
}

/** Hạn đang áp cho đơn (chỉ đơn chờ xác nhận / chờ lấy hàng), null nếu không còn hạn nào. */
export function orderSla(
  order: SlaOrder,
  now = new Date(),
  sla: ShopSla = DEFAULT_SLA,
): OrderSla | null {
  let kind: OrderSla['kind'];
  let deadline: Date;
  let soonHours: number;
  if (order.status === 'PENDING_CONFIRMATION') {
    kind = 'CONFIRM';
    deadline = new Date(order.createdAt.getTime() + sla.confirmHours * HOUR);
    soonHours = soonOf(sla.confirmHours);
  } else if (order.status === 'PENDING_PICKUP') {
    const confirmed = enteredAt(order, 'PENDING_PICKUP') ?? order.createdAt;
    kind = 'HANDOVER';
    deadline = new Date(confirmed.getTime() + sla.handoverHours * HOUR);
    soonHours = soonOf(sla.handoverHours);
  } else {
    return null;
  }
  const left = deadline.getTime() - now.getTime();
  const state: SlaState =
    left <= 0 ? 'OVERDUE' : left <= soonHours * HOUR ? 'SOON' : 'OK';
  return { kind, deadline, state };
}

export interface MetricsOrder extends SlaOrder {
  history: Array<{
    newStatus: string;
    createdAt: Date;
    actorType: string;
    reason: string | null;
  }>;
}

/**
 * Chỉ số vận hành (GĐ4.6) trên các đơn đặt trong kỳ:
 * - Hủy do shop: hủy bởi shop hoặc tự hủy vì quá hạn xác nhận (không tính người mua tự hủy, hoàn hàng).
 * - Xử lý trễ: trong các đơn đã bàn giao, đơn xác nhận hoặc bàn giao quá hạn của shop (`sla`).
 * - Thời gian xử lý: từ lúc đặt đến lúc bàn giao (sang Đang giao), trung bình theo giờ.
 */
export function operationMetrics(
  orders: MetricsOrder[],
  sla: ShopSla = DEFAULT_SLA,
) {
  let shopCancelled = 0;
  let handedOver = 0;
  let late = 0;
  let totalHours = 0;
  for (const o of orders) {
    const cancel = o.history.find((h) => h.newStatus === 'CANCELLED');
    if (
      cancel &&
      (cancel.actorType === 'SELLER' ||
        (cancel.actorType === 'SYSTEM' &&
          !!cancel.reason?.startsWith(AUTO_CANCEL_PREFIX)))
    ) {
      shopCancelled++;
    }
    const confirmedAt = enteredAt(o, 'PENDING_PICKUP');
    const handoverAt = firstEntered(o, 'PENDING_DELIVERY');
    if (handoverAt) {
      handedOver++;
      const confirmLate = confirmedAt
        ? confirmedAt.getTime() - o.createdAt.getTime() >
          sla.confirmHours * HOUR
        : false;
      const handoverLate = confirmedAt
        ? handoverAt.getTime() - confirmedAt.getTime() >
          sla.handoverHours * HOUR
        : false;
      if (confirmLate || handoverLate) late++;
      totalHours += (handoverAt.getTime() - o.createdAt.getTime()) / HOUR;
    }
  }
  const pct = (n: number, d: number) =>
    d ? Math.round((n / d) * 1000) / 10 : 0;
  return {
    totalOrders: orders.length,
    shopCancelled,
    shopCancelRate: pct(shopCancelled, orders.length),
    handedOver,
    lateOrders: late,
    lateRate: pct(late, handedOver),
    avgProcessingHours: handedOver
      ? Math.round((totalHours / handedOver) * 10) / 10
      : null,
  };
}

function firstEntered(order: SlaOrder, status: string): Date | null {
  let at: Date | null = null;
  for (const h of order.history ?? []) {
    if (h.newStatus === status && (!at || h.createdAt < at)) at = h.createdAt;
  }
  return at;
}
