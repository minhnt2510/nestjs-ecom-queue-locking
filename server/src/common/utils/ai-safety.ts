/**
 * Lớp an toàn chung cho các tính năng AI (hàm thuần để unit test):
 * - Giới hạn số lượt gọi theo người dùng/IP trong một cửa sổ thời gian (chống gọi dồn làm tốn phí).
 * - Che email, số điện thoại trước khi gửi nội dung cho dịch vụ AI bên ngoài.
 */

export interface RateWindow {
  count: number;
  resetAt: number;
}

/**
 * Cửa sổ cố định: trả về số giây phải chờ nếu đã vượt giới hạn, 0 nếu còn lượt (và tính lượt này).
 */
export function takeRateToken(
  store: Map<string, RateWindow>,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
): number {
  const w = store.get(key);
  if (!w || w.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }
  if (w.count >= limit) return Math.max(1, Math.ceil((w.resetAt - now) / 1000));
  w.count += 1;
  return 0;
}

/** Dọn các cửa sổ đã hết hạn để bộ nhớ không tăng mãi. */
export function pruneRateStore(store: Map<string, RateWindow>, now: number) {
  for (const [k, w] of store) if (w.resetAt <= now) store.delete(k);
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Số điện thoại Việt Nam: 0xxxxxxxxx (10 số) hoặc +84/84 + 9 số, cho phép dấu cách, chấm, gạch ở giữa
const PHONE_RE = /(?<![\d.])(?:\+?84|0)(?:[\s.-]?\d){9}(?!\d)/g;

/** Che email và số điện thoại trong văn bản gửi cho AI. */
export function redactPii(text: string): string {
  return text.replace(EMAIL_RE, '[email]').replace(PHONE_RE, '[số điện thoại]');
}
