import type { ShippingProviderCode } from '../../../generated/prisma/client.js';
import { shippingFee, type Zone } from './shipping.tariff.js';

/**
 * Cách giao hàng của shop (GĐ3.3). Mỗi cách giao là một provider; thêm hãng thật (GHN, GHTK...) chỉ cần
 * viết provider mới và đăng ký vào `ShippingProviderRegistry`, không sửa luồng đơn/vận đơn.
 */
export interface ShippingProvider {
  readonly code: ShippingProviderCode;
  readonly label: string;
  /** true: cấp vận đơn qua hãng, trạng thái đơn đi theo webhook. false: shop tự đổi trạng thái đơn. */
  readonly usesCarrier: boolean;
  /** Phí vận chuyển cho một kiện (VND). */
  quote(zone: Zone, weightGram: number): number;
}

/** Mốc hành trình hãng gửi về (phần được ký). */
export interface CarrierEventKey {
  trackingCode: string;
  status: string;
  eventKey: string;
}

/** Provider có hãng vận chuyển: cấp mã vận đơn và nhận webhook có ký. */
export interface CarrierProvider extends ShippingProvider {
  readonly usesCarrier: true;
  /** Gọi hãng tạo vận đơn, trả mã vận đơn. */
  createTrackingCode(shipmentId: number, now?: Date): Promise<string>;
  /** Kiểm chữ ký webhook của hãng. */
  verifyWebhook(event: CarrierEventKey, signature: string | undefined): boolean;
}

export function isCarrier(p: ShippingProvider): p is CarrierProvider {
  return p.usesCarrier;
}

/** Shop tự giao: không có vận đơn hãng, dùng chung bảng giá. */
export const selfDeliveryProvider: ShippingProvider = {
  code: 'SELF',
  label: 'Shop tự giao',
  usesCarrier: false,
  quote: shippingFee,
};

/** Bảng giá theo cách giao (dùng ở báo giá giỏ hàng, không cần DI). */
export const QUOTE_BY_PROVIDER: Record<
  ShippingProviderCode,
  (zone: Zone, weightGram: number) => number
> = {
  SELF: (zone, weightGram) => selfDeliveryProvider.quote(zone, weightGram),
  SIM: shippingFee,
};
