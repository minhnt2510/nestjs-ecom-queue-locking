/**
 * Chuyển khoản VietQR vào tài khoản ngân hàng của sàn, xác nhận tự động qua webhook SePay
 * (SePay theo dõi biến động số dư và gọi về khi có tiền vào). Hàm thuần để unit test.
 */
import { timingSafeEqual } from 'node:crypto';

/** Phương thức thanh toán trực tuyến: tiền về tài khoản của sàn, sàn là bên hoàn tiền khi hủy/trả. */
export const PLATFORM_PAID_METHODS = ['VNPAY', 'VIETQR'] as const;
export const isPlatformPaid = (method: string) =>
  (PLATFORM_PAID_METHODS as readonly string[]).includes(method);

/** Nội dung chuyển khoản gắn với giao dịch: chữ và số, không dấu cách, để app ngân hàng nào cũng giữ nguyên. */
export function transferContentFor(intentId: number) {
  return `VDR${intentId}`;
}

/**
 * Tìm mã giao dịch trong webhook. SePay có thể tự nhận diện mã (trường `code`, khi cấu hình tiền tố VDR)
 * hoặc chỉ gửi nguyên nội dung chuyển khoản, có khi bị ngân hàng chèn thêm chữ hai bên.
 */
export function parseIntentId(
  code: string | null | undefined,
  content: string | null | undefined,
): number | null {
  for (const text of [code, content]) {
    const m = (text ?? '').match(/VDR\s*(\d{1,10})/i);
    if (m) {
      const id = Number(m[1]);
      if (Number.isSafeInteger(id) && id > 0) return id;
    }
  }
  return null;
}

/** Ảnh QR theo chuẩn VietQR (dịch vụ ảnh công khai của vietqr.io, không cần khóa API). */
export function vietQrImageUrl(input: {
  bankBin: string;
  accountNo: string;
  accountName: string;
  amount: number;
  content: string;
  template?: string;
}) {
  const params = new URLSearchParams({
    amount: String(Math.round(input.amount)),
    addInfo: input.content,
    accountName: input.accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(input.bankBin)}-${encodeURIComponent(input.accountNo)}-${input.template ?? 'compact2'}.png?${params}`;
}

/** Header xác thực của SePay khi chọn kiểu API Key: `Authorization: Apikey <khóa>`. So sánh thời gian hằng. */
export function sepayAuthOk(
  header: string | undefined,
  apiKey: string | undefined,
) {
  if (!apiKey || !header) return false;
  const expected = Buffer.from(`Apikey ${apiKey}`);
  const got = Buffer.from(header.trim());
  return got.length === expected.length && timingSafeEqual(got, expected);
}
