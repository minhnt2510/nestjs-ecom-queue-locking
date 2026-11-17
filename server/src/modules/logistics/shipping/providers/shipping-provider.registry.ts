import { BadRequestException, Injectable } from '@nestjs/common';
import type { ShippingProviderCode } from '../../../../../generated/prisma/client.js';
import {
  isCarrier,
  selfDeliveryProvider,
  type CarrierProvider,
  type ShippingProvider,
} from '../../../../domain/shipping/shipping-provider.js';
import { SimCarrierProvider } from './sim-carrier.provider.js';

/** Danh sách cách giao đang hỗ trợ (GĐ3.3). */
@Injectable()
export class ShippingProviderRegistry {
  private readonly providers: Record<ShippingProviderCode, ShippingProvider>;

  constructor(readonly sim: SimCarrierProvider) {
    this.providers = { SELF: selfDeliveryProvider, SIM: sim };
  }

  get(code: ShippingProviderCode | null | undefined): ShippingProvider {
    return this.providers[code ?? 'SIM'];
  }

  /** Provider có hãng; cách giao không qua hãng thì báo lỗi rõ cho shop. */
  carrier(code: ShippingProviderCode | null | undefined): CarrierProvider {
    const p = this.get(code);
    if (!isCarrier(p)) {
      throw new BadRequestException(
        `Shop đang dùng "${p.label}". Đổi sang giao qua hãng trong Cài đặt shop để tạo vận đơn.`,
      );
    }
    return p;
  }

  list() {
    return Object.values(this.providers).map((p) => ({
      code: p.code,
      label: p.label,
      usesCarrier: p.usesCarrier,
    }));
  }
}
