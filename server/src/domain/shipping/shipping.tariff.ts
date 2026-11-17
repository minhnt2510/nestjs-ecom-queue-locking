/**
 * Bảng giá phí vận chuyển GĐ3 (provider Mô phỏng và Tự giao dùng chung; chốt 13/10 không dùng GHN).
 * Hàm thuần để unit test. Mọi số tiền là số nguyên VND.
 *
 *   - Cùng tỉnh/thành: 20.000đ · cùng miền: 30.000đ · khác miền: 40.000đ
 *   - Đã gồm 1 kg đầu; mỗi 500 g tiếp theo (làm tròn lên) +5.000đ
 *   - SKU chưa khai cân nặng tính 500 g
 *   - Không biết tỉnh lấy hàng của shop → tính như khác miền (giá cao nhất, không thu thiếu)
 */
export type Region = 'NORTH' | 'CENTRAL' | 'SOUTH';

export const TARIFF = {
  sameProvince: 20_000,
  sameRegion: 30_000,
  nearRegion: 35_000,
  crossRegion: 45_000,
  includedGram: 1_000,
  stepGram: 500,
  stepFee: 5_000,
  defaultSkuGram: 500,
} as const;

export interface AreaRef {
  code: string;
  region: Region;
}

export type Zone =
  'SAME_PROVINCE' | 'SAME_REGION' | 'NEAR_REGION' | 'CROSS_REGION';

export function zoneOf(from: AreaRef | null | undefined, to: AreaRef): Zone {
  if (!from) return 'CROSS_REGION';
  if (from.code === to.code) return 'SAME_PROVINCE';
  if (from.region === to.region) return 'SAME_REGION';
  // Xuyên miền xa nhất giữa 2 đầu đất nước (Bắc <-> Nam)
  if (
    (from.region === 'NORTH' && to.region === 'SOUTH') ||
    (from.region === 'SOUTH' && to.region === 'NORTH')
  ) {
    return 'CROSS_REGION';
  }
  // Cận miền liền kề (Bắc <-> Trung hoặc Trung <-> Nam)
  return 'NEAR_REGION';
}

/** Tổng khối lượng của các dòng hàng (gram). */
export function totalWeight(
  lines: Array<{ weightGram?: number | null; quantity: number }>,
): number {
  return lines.reduce(
    (sum, l) =>
      sum +
      (l.weightGram && l.weightGram > 0
        ? l.weightGram
        : TARIFF.defaultSkuGram) *
        l.quantity,
    0,
  );
}

export function shippingFee(zone: Zone, weightGram: number): number {
  const base =
    zone === 'SAME_PROVINCE'
      ? TARIFF.sameProvince
      : zone === 'SAME_REGION'
        ? TARIFF.sameRegion
        : zone === 'NEAR_REGION'
          ? TARIFF.nearRegion
          : TARIFF.crossRegion;
  const extra = Math.max(0, weightGram - TARIFF.includedGram);
  return base + Math.ceil(extra / TARIFF.stepGram) * TARIFF.stepFee;
}
