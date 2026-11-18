/**
 * Trả hàng một phần (GĐ8). Hàm thuần để unit test.
 */

export const RETURN_WINDOW_DAYS = 7;
/** Shop có ngần này giờ để phản hồi; quá hạn → người mua được quyền khiếu nại lên sàn (không tự chuyển). */
export const SHOP_RESPONSE_HOURS = 48;
/** Khoảng quét để gửi thông báo quá hạn (mỗi yêu cầu chỉ gửi một lần, chống trùng bằng dedupeKey). */
export const OVERDUE_NOTICE_WINDOW_HOURS = 72;

export function isShopOverdue(createdAt: Date, now = new Date()) {
  return now.getTime() - createdAt.getTime() > SHOP_RESPONSE_HOURS * 3_600_000;
}

/** Trạng thái còn "mở": chặn tạo yêu cầu mới chồng lên cùng đơn. */
export const OPEN_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'SHIPPING_BACK',
  'RECEIVED',
  'DISPUTED',
] as const;
/** Trạng thái giữ số lượng (đã trả hoặc đang trả) khi tính phần còn trả được. */
export const HOLDING_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'SHIPPING_BACK',
  'RECEIVED',
  'REFUNDED',
  'DISPUTED',
] as const;

/** Luồng trạng thái hợp lệ. */
export const RETURN_FLOW: Record<string, string[]> = {
  // DISPUTED từ REQUESTED: người mua khiếu nại khi shop quá hạn phản hồi, hoặc shop đưa lên sàn (UC25)
  REQUESTED: ['APPROVED', 'REJECTED', 'CANCELLED', 'DISPUTED'],
  APPROVED: ['SHIPPING_BACK', 'CANCELLED'],
  // DISPUTED từ SHIPPING_BACK: shop nhận hàng trả về nhưng không đúng như yêu cầu → khiếu nại lên sàn (UC25)
  SHIPPING_BACK: ['RECEIVED', 'DISPUTED'],
  RECEIVED: ['REFUNDED'],
  REJECTED: ['DISPUTED'],
  // Sàn phân xử: chấp nhận trả (APPROVED, hoặc quay lại SHIPPING_BACK để shop nhận hàng và hoàn tiền) / giữ từ chối
  DISPUTED: ['APPROVED', 'REJECTED', 'SHIPPING_BACK'],
  REFUNDED: [],
  CANCELLED: [],
};

export function canMove(from: string, to: string) {
  return (RETURN_FLOW[from] ?? []).includes(to);
}

/**
 * "Chưa nhận được hàng": không có hàng để gửi trả. Shop (hoặc sàn khi phân xử) đồng ý thì hoàn tiền
 * ngay, bỏ qua bước cấp vận đơn chiều về / người mua gửi hàng / shop nhận hàng.
 */
export function isNoGoodsReason(reason: string) {
  return reason === 'NOT_RECEIVED';
}

/**
 * Yêu cầu "chưa nhận được hàng" luôn gồm toàn bộ đơn, nên chỉ hợp lệ khi chưa dòng nào nằm trong yêu cầu
 * trả khác (đã trả một phần nghĩa là đã nhận hàng). Hoàn cả phí ship người mua đã trả.
 */
export function notReceivedRequest(
  items: Array<{ id: number; quantity: number }>,
  held: Map<number, number>,
  /** shippingFee đã trừ giảm phí ship */
  order: { total: number; shippingFee: number },
): { items: RequestedLine[]; shippingRefund: number; error: string | null } {
  const anyHeld = items.some((s) => (held.get(s.id) ?? 0) > 0);
  if (anyHeld)
    return {
      items: [],
      shippingRefund: 0,
      error:
        'Đơn đã có sản phẩm được trả hàng nên không thể báo chưa nhận được hàng.',
    };
  return {
    items: items.map((s) => ({ snapshotId: s.id, quantity: s.quantity })),
    shippingRefund: Math.max(0, Math.min(order.total, order.shippingFee)),
    error: null,
  };
}

export interface SnapshotLine {
  id: number;
  skuId: number;
  quantity: number;
  /** Đơn giá thực trả (đã trừ giảm giá sản phẩm/flash sale/combo/voucher phân bổ vào dòng) */
  price: number;
  /** Thành tiền thực trả của cả dòng (đồng). 0 = dữ liệu cũ, tính theo đơn giá. */
  lineTotal?: number;
}

/**
 * Tiền hoàn cho `qty` sản phẩm của một dòng, khi `already` sản phẩm của dòng đã nằm trong yêu cầu khác.
 * Chia theo thành tiền dòng và tính lũy kế, nên trả hết dòng (dù qua nhiều lần) hoàn đúng bằng số đã trả.
 */
export function lineRefund(s: SnapshotLine, qty: number, already = 0): number {
  if (s.lineTotal && s.lineTotal > 0) {
    const upTo = (n: number) => Math.floor((s.lineTotal! * n) / s.quantity);
    return upTo(already + qty) - upTo(already);
  }
  return Math.round(s.price * qty);
}

export interface RequestedLine {
  snapshotId: number;
  quantity: number;
}

export interface ReturnLine {
  snapshotId: number;
  skuId: number;
  quantity: number;
  refund: number;
}

/**
 * Kiểm số lượng và tính tiền hoàn theo giá snapshot (GĐ8.5–8.6).
 * `held`: số lượng mỗi dòng đã nằm trong yêu cầu khác (đang mở hoặc đã hoàn).
 * Tổng hoàn không vượt `maxRefund` (tiền hàng của đơn sau giảm, không gồm phí ship).
 */
export function buildReturnLines(
  items: SnapshotLine[],
  requested: RequestedLine[],
  held: Map<number, number>,
  maxRefund: number,
): { lines: ReturnLine[]; total: number; errors: string[] } {
  const errors: string[] = [];
  const byId = new Map(items.map((s) => [s.id, s]));
  const seen = new Set<number>();
  const lines: ReturnLine[] = [];
  if (!requested.length) errors.push('Chọn ít nhất một sản phẩm cần trả.');
  for (const r of requested) {
    const s = byId.get(r.snapshotId);
    if (!s) {
      errors.push(`Dòng #${r.snapshotId} không thuộc đơn.`);
      continue;
    }
    if (seen.has(r.snapshotId)) {
      errors.push(`Dòng #${r.snapshotId} bị lặp.`);
      continue;
    }
    seen.add(r.snapshotId);
    const left = s.quantity - (held.get(s.id) ?? 0);
    if (!Number.isInteger(r.quantity) || r.quantity < 1)
      errors.push(`Số lượng trả của dòng #${s.id} phải từ 1.`);
    else if (r.quantity > left)
      errors.push(
        `Dòng #${s.id} chỉ còn trả được ${Math.max(0, left)} sản phẩm.`,
      );
    else
      lines.push({
        snapshotId: s.id,
        skuId: s.skuId,
        quantity: r.quantity,
        refund: lineRefund(s, r.quantity, held.get(s.id) ?? 0),
      });
  }
  let total = lines.reduce((sum, l) => sum + l.refund, 0);
  if (total > maxRefund && lines.length) {
    // Làm tròn từng dòng có thể vượt tiền hàng của đơn vài đồng: trừ phần dư vào dòng cuối.
    const over = total - maxRefund;
    lines[lines.length - 1].refund = Math.max(
      0,
      lines[lines.length - 1].refund - over,
    );
    total = maxRefund;
  }
  return { lines, total, errors };
}

/** Còn trong hạn 7 ngày kể từ lúc giao. */
export function withinWindow(deliveredAt: Date | null, now = new Date()) {
  return (
    !!deliveredAt &&
    now.getTime() - deliveredAt.getTime() <= RETURN_WINDOW_DAYS * 86_400_000
  );
}

/** UC25: shop được khiếu nại lên sàn khi yêu cầu đang chờ shop xử lý hoặc hàng trả đang về shop. */
export const SHOP_DISPUTABLE = ['REQUESTED', 'SHIPPING_BACK'] as const;

export function canShopDispute(
  status: string,
  resolution: string | null | undefined,
) {
  return !resolution && (SHOP_DISPUTABLE as readonly string[]).includes(status);
}

/** Shop khiếu nại lên sàn: nội dung ghi vào disputeNote với tiền tố này (không còn cột riêng cho bên khiếu nại). */
export const SHOP_DISPUTE_PREFIX = 'Shop khiếu nại: ';

export function disputedByOf(r: {
  disputeNote: string | null;
}): 'SHOP' | 'BUYER' {
  return r.disputeNote?.startsWith(SHOP_DISPUTE_PREFIX) ? 'SHOP' : 'BUYER';
}

/** Shop khiếu nại khi hàng trả đang về (đã có mã vận đơn chiều về) hay ngay từ lúc chờ shop xử lý. */
export function disputedFromOf(r: {
  returnTrackingCode: string | null;
}): 'SHIPPING_BACK' | 'REQUESTED' {
  return r.returnTrackingCode ? 'SHIPPING_BACK' : 'REQUESTED';
}
