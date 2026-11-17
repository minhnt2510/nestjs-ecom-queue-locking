import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Mã xác minh in trên nhãn vận đơn (trong QR): HMAC của mã đơn bằng khoá bí mật của máy chủ.
 * Người ngoài không tự tạo được mã hợp lệ cho đơn khác → quét QR biết ngay nhãn thật hay giả.
 * Không gắn mã vận đơn để nhãn in trước khi có vận đơn vẫn hợp lệ.
 */
export function orderVerifyCode(orderId: number, secret: string): string {
  return createHmac('sha256', secret)
    .update(`order-verify:${orderId}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
}

export function checkOrderVerifyCode(
  orderId: number,
  code: string,
  secret: string,
): boolean {
  const expected = Buffer.from(orderVerifyCode(orderId, secret));
  const got = Buffer.from(
    String(code ?? '')
      .trim()
      .toUpperCase(),
  );
  return got.length === expected.length && timingSafeEqual(got, expected);
}
