/**
 * Tín hiệu theo luật cho hồ sơ khiếu nại trả hàng (hàm thuần, unit test được).
 * Dùng làm đầu vào cho AI và làm phương án dự phòng khi AI không trả lời.
 * Không bao giờ tự quyết: kết quả chỉ là gợi ý để admin đọc.
 */

export type Leaning = 'BUYER' | 'SHOP' | 'NEUTRAL';
export type DisputeSuggestion = 'APPROVE_RETURN' | 'REJECT' | 'UNCLEAR';

export interface DisputeSignal {
  key: string;
  leaning: Leaning;
  text: string;
}

export interface DisputeFacts {
  reason: string;
  hasBuyerNote: boolean;
  evidenceCount: number;
  shopReplied: boolean;
  shopLate: boolean;
  /** Số ngày từ lúc giao hàng tới lúc gửi yêu cầu (null nếu không rõ ngày giao). */
  daysAfterDelivery: number | null;
  buyer: {
    orders: number;
    returns: number;
    refunded: number;
    rejected: number;
  };
  shop: { returns: number; rejected: number };
  messages: { fromBuyer: number; fromShop: number };
}

/** Lý do mà lỗi thuộc về shop hoặc hàng hóa, cần ảnh/video để chứng minh. */
const DEFECT_REASONS = new Set([
  'DAMAGED',
  'WRONG_ITEM',
  'NOT_AS_DESCRIBED',
  'MISSING_PART',
]);

export function disputeSignals(f: DisputeFacts): DisputeSignal[] {
  const out: DisputeSignal[] = [];
  const defect = DEFECT_REASONS.has(f.reason);

  if (defect && f.evidenceCount > 0) {
    out.push({
      key: 'evidence',
      leaning: 'BUYER',
      text: `Lý do thuộc lỗi hàng hóa và người mua có ${f.evidenceCount} ảnh/video minh chứng.`,
    });
  } else if (defect) {
    out.push({
      key: 'no-evidence',
      leaning: 'SHOP',
      text: 'Lý do thuộc lỗi hàng hóa nhưng người mua không gửi ảnh/video minh chứng.',
    });
  } else if (f.reason === 'CHANGED_MIND') {
    out.push({
      key: 'changed-mind',
      leaning: 'SHOP',
      text: 'Người mua đổi ý: chỉ hợp lệ khi hàng còn nguyên tem, shop có quyền từ chối nếu không đáp ứng.',
    });
  } else if (f.reason === 'NOT_RECEIVED') {
    out.push({
      key: 'not-received',
      leaning: 'NEUTRAL',
      text: 'Người mua báo chưa nhận được hàng: đối chiếu hành trình vận đơn (lần giao, nơi giao, người nhận) trước khi kết luận.',
    });
  }

  if (!f.hasBuyerNote)
    out.push({
      key: 'no-note',
      leaning: 'NEUTRAL',
      text: 'Người mua không mô tả vấn đề bằng chữ.',
    });

  if (f.shopLate) {
    out.push({
      key: 'shop-late',
      leaning: 'BUYER',
      text: 'Shop không phản hồi trong hạn 48 giờ.',
    });
  } else if (!f.shopReplied) {
    out.push({
      key: 'shop-silent',
      leaning: 'NEUTRAL',
      text: 'Shop chưa đưa ra lý do từ chối.',
    });
  }

  if (f.daysAfterDelivery !== null && f.daysAfterDelivery > 5) {
    out.push({
      key: 'late-request',
      leaning: 'NEUTRAL',
      text: `Yêu cầu gửi sau khi giao ${f.daysAfterDelivery} ngày, gần hết hạn 7 ngày.`,
    });
  }

  if (
    f.buyer.returns >= 3 &&
    f.buyer.orders > 0 &&
    f.buyer.returns / f.buyer.orders >= 0.3
  ) {
    out.push({
      key: 'buyer-frequent',
      leaning: 'SHOP',
      text: `Người mua trả hàng nhiều: ${f.buyer.returns}/${f.buyer.orders} đơn (${Math.round((f.buyer.returns / f.buyer.orders) * 100)}%).`,
    });
  }
  if (f.buyer.rejected >= 2) {
    out.push({
      key: 'buyer-rejected',
      leaning: 'SHOP',
      text: `Người mua đã có ${f.buyer.rejected} yêu cầu trả hàng bị từ chối trước đó.`,
    });
  }
  if (f.shop.returns >= 4 && f.shop.rejected / f.shop.returns >= 0.5) {
    out.push({
      key: 'shop-rejects-often',
      leaning: 'BUYER',
      text: `Shop từ chối nhiều: ${f.shop.rejected}/${f.shop.returns} yêu cầu trả hàng.`,
    });
  }

  if (f.messages.fromShop === 0 && f.messages.fromBuyer > 0) {
    out.push({
      key: 'shop-no-chat',
      leaning: 'NEUTRAL',
      text: 'Người mua có nhắn tin nhưng shop không trả lời trong thời gian xử lý.',
    });
  }
  return out;
}

/** Gợi ý theo luật: cộng điểm hai phía, chênh từ 2 trở lên mới nghiêng về một bên. */
export function ruleSuggestion(signals: DisputeSignal[]): DisputeSuggestion {
  const score = signals.reduce(
    (s, x) => s + (x.leaning === 'BUYER' ? 1 : x.leaning === 'SHOP' ? -1 : 0),
    0,
  );
  if (score >= 2) return 'APPROVE_RETURN';
  if (score <= -2) return 'REJECT';
  return 'UNCLEAR';
}

/** Che số điện thoại và email trong tin nhắn trước khi gửi cho AI. */
export function maskContact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(\+?84|0)(\s?[.-]?\d){8,10}/g, '[số điện thoại]');
}

/**
 * Thời điểm theo giờ Việt Nam để đưa cho AI ("07/11/2026 00:26 (giờ VN)").
 * Gửi chuỗi ISO (UTC) thì AI hay đọc nhầm ngày, lệch một ngày so với giao diện.
 */
export function vnTime(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')} (giờ VN)`;
}

/** Nhãn tiếng Việt cho mã trong hồ sơ, để câu trả lời của AI không lộ mã nội bộ. */
const LABELS: Record<string, string> = {
  DAMAGED: 'hàng bị hư hỏng',
  WRONG_ITEM: 'giao sai hàng',
  NOT_AS_DESCRIBED: 'hàng không đúng mô tả',
  MISSING_PART: 'thiếu phụ kiện/bộ phận',
  CHANGED_MIND: 'đổi ý',
  NOT_RECEIVED: 'chưa nhận được hàng',
  OTHER: 'lý do khác',
  REQUESTED: 'chờ shop phản hồi',
  APPROVED: 'shop đã đồng ý',
  REJECTED: 'shop đã từ chối',
  SHIPPING_BACK: 'đang gửi hàng về shop',
  RECEIVED: 'shop đã nhận hàng trả',
  REFUNDED: 'đã hoàn tiền',
  DISPUTED: 'đang khiếu nại, chờ sàn phân xử',
  CANCELLED: 'đã hủy',
  PENDING_CONFIRMATION: 'chờ shop xác nhận',
  PENDING_PICKUP: 'chờ lấy hàng',
  PENDING_DELIVERY: 'đang giao',
  DELIVERED: 'đã giao',
  RETURNED: 'đã hoàn về shop',
  DELIVERY_FAILED: 'giao không thành công',
  COD: 'thanh toán khi nhận hàng',
  VIETQR: 'chuyển khoản VietQR',
  VNPAY: 'VNPAY',
  BUYER: 'người mua',
  SHOP: 'shop',
};

export function viLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return LABELS[code] ?? code;
}
