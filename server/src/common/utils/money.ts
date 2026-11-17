/**
 * Quy tắc tiền của sàn (chốt 21/10/2026): mọi số tiền là số nguyên, đơn vị đồng.
 *
 * - Phí sàn = 5% doanh thu, làm tròn LÊN đến đồng.
 * - Shop nhận phần còn lại = doanh thu − phí, nên phí + phần shop nhận luôn đúng bằng doanh thu.
 * - Doanh thu của một đơn = tiền hàng sau mọi giảm giá, không gồm phí vận chuyển
 *   (= totalAmount − shippingFee + shippingDiscount), cùng cơ sở với số tiền tối đa được hoàn khi trả hàng.
 */
export const PLATFORM_FEE_PERCENT = 5;

/** Kiểm một giá trị là số nguyên đồng hợp lệ (không âm nếu `allowNegative` = false). */
export function assertDong(
  value: number,
  label = 'Số tiền',
  allowNegative = false,
): number {
  if (!Number.isSafeInteger(value))
    throw new Error(`${label} phải là số nguyên đồng (nhận ${value}).`);
  if (!allowNegative && value < 0)
    throw new Error(`${label} không được âm (nhận ${value}).`);
  return value;
}

/** Phí sàn của một khoản doanh thu, làm tròn lên đến đồng. */
export function platformFee(gross: number): number {
  assertDong(gross, 'Doanh thu');
  return Math.ceil((gross * PLATFORM_FEE_PERCENT) / 100);
}

/** Phần shop thực nhận sau phí sàn. */
export function sellerNet(gross: number): number {
  return gross - platformFee(gross);
}

/** Doanh thu (tiền hàng sau giảm, không gồm phí ship) của một đơn thuộc một shop. */
export function orderMerchandiseTotal(order: {
  totalAmount: number;
  shippingFee: number;
  shippingDiscount: number;
}): number {
  return Math.max(
    0,
    order.totalAmount - order.shippingFee + order.shippingDiscount,
  );
}

/**
 * Thành tiền thực trả của một dòng hàng. Dòng tạo sau khi chuẩn hóa tiền có `lineTotal` chính xác;
 * `price` chỉ là đơn giá làm tròn để hiển thị nên không nhân lại khi đã có `lineTotal`.
 */
export function lineAmount(line: {
  price: number;
  quantity: number;
  lineTotal?: number | null;
}): number {
  return line.lineTotal && line.lineTotal > 0
    ? line.lineTotal
    : Math.round(line.price * line.quantity);
}

/** Đổi BigInt (cột ví) sang number. An toàn tới 9 triệu tỷ đồng. */
export function toDong(value: bigint | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === 'bigint' ? Number(value) : value;
  if (!Number.isSafeInteger(n))
    throw new Error(`Số tiền vượt giới hạn an toàn: ${value}`);
  return n;
}
