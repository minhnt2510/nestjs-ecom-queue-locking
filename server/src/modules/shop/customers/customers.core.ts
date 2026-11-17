/**
 * Khách hàng của shop (GĐ7.1–7.3). Hàm thuần để unit test.
 */

export const SEGMENTS = [
  'BUYERS',
  'NEW',
  'LOYAL',
  'VIP',
  'AT_RISK',
  'FOLLOWERS',
  'FOLLOWER_NO_ORDER',
] as const;
export type Segment = (typeof SEGMENTS)[number];

export const SEGMENT_LABEL: Record<Segment, string> = {
  BUYERS: 'Đã mua hàng',
  NEW: 'Khách mới',
  LOYAL: 'Khách quen',
  VIP: 'Khách VIP',
  AT_RISK: 'Lâu chưa quay lại',
  FOLLOWERS: 'Người theo dõi',
  FOLLOWER_NO_ORDER: 'Theo dõi nhưng chưa mua',
};

export const SEGMENT_RULES = {
  /** Khách mới: đúng 1 đơn, đặt trong 30 ngày gần đây */
  newDays: 30,
  /** Khách quen: từ 3 đơn */
  loyalOrders: 3,
  /** VIP: tổng chi từ 10 triệu */
  vipSpent: 10_000_000,
  /** Lâu chưa quay lại: đơn gần nhất cách đây hơn 60 ngày */
  atRiskDays: 60,
} as const;

export interface CustomerStats {
  orders: number;
  spent: number;
  lastOrderAt: Date | null;
  following: boolean;
}

const DAY = 86_400_000;

export function segmentsOf(c: CustomerStats, now = new Date()): Segment[] {
  const out: Segment[] = [];
  const since = c.lastOrderAt
    ? now.getTime() - c.lastOrderAt.getTime()
    : Infinity;
  if (c.orders > 0) out.push('BUYERS');
  if (c.orders === 1 && since <= SEGMENT_RULES.newDays * DAY) out.push('NEW');
  if (c.orders >= SEGMENT_RULES.loyalOrders) out.push('LOYAL');
  if (c.spent >= SEGMENT_RULES.vipSpent) out.push('VIP');
  if (c.orders > 0 && since > SEGMENT_RULES.atRiskDays * DAY)
    out.push('AT_RISK');
  if (c.following) out.push('FOLLOWERS');
  if (c.following && c.orders === 0) out.push('FOLLOWER_NO_ORDER');
  return out;
}
