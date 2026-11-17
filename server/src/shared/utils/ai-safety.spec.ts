import {
  pruneRateStore,
  redactPii,
  takeRateToken,
  type RateWindow,
} from './ai-safety.js';

describe('lớp an toàn AI', () => {
  it('giới hạn số lượt trong một cửa sổ và mở lại khi hết cửa sổ', () => {
    const store = new Map<string, RateWindow>();
    for (let i = 0; i < 3; i++)
      expect(takeRateToken(store, 'u:1', 1000, 3, 60_000)).toBe(0);
    expect(takeRateToken(store, 'u:1', 2000, 3, 60_000)).toBe(59);
    expect(takeRateToken(store, 'u:2', 2000, 3, 60_000)).toBe(0);
    expect(takeRateToken(store, 'u:1', 61_001, 3, 60_000)).toBe(0);
    pruneRateStore(store, 200_000);
    expect(store.size).toBe(0);
  });

  it('che email và số điện thoại, giữ nguyên giá tiền và mã đơn', () => {
    const out = redactPii(
      'Liên hệ an.nguyen@gmail.com hoặc 0912 345 678, +84912345678. Đơn #123 giá 1500000đ',
    );
    expect(out).toBe(
      'Liên hệ [email] hoặc [số điện thoại], [số điện thoại]. Đơn #123 giá 1500000đ',
    );
  });
});
