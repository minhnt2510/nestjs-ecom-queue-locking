import { BROADCAST_LIMITS, segmentsOf, withinCooldown } from './customers.core.js';

const now = new Date('2026-11-01T00:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

describe('segmentsOf', () => {
  it('khách mới: 1 đơn trong 30 ngày', () => {
    expect(segmentsOf({ orders: 1, spent: 500_000, lastOrderAt: daysAgo(3), following: false }, now)).toEqual(['BUYERS', 'NEW']);
  });
  it('khách quen, VIP, lâu chưa quay lại', () => {
    expect(segmentsOf({ orders: 4, spent: 12_000_000, lastOrderAt: daysAgo(90), following: true }, now)).toEqual([
      'BUYERS',
      'LOYAL',
      'VIP',
      'AT_RISK',
      'FOLLOWERS',
    ]);
  });
  it('theo dõi nhưng chưa mua', () => {
    expect(segmentsOf({ orders: 0, spent: 0, lastOrderAt: null, following: true }, now)).toEqual(['FOLLOWERS', 'FOLLOWER_NO_ORDER']);
  });
  it('1 đơn cũ không còn là khách mới', () => {
    expect(segmentsOf({ orders: 1, spent: 100_000, lastOrderAt: daysAgo(40), following: false }, now)).toEqual(['BUYERS']);
  });
});

describe('withinCooldown', () => {
  it('chặn gửi lại trong 72 giờ', () => {
    expect(withinCooldown(new Date(now.getTime() - 71 * 3_600_000), now)).toBe(true);
    expect(withinCooldown(new Date(now.getTime() - BROADCAST_LIMITS.perCustomerHours * 3_600_000), now)).toBe(false);
    expect(withinCooldown(null, now)).toBe(false);
  });
});
