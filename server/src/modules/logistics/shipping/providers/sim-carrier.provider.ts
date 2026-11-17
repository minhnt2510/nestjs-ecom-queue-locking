import { Injectable } from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConfigService } from '../../../../core/config/config.service.js';
import type {
  CarrierEventKey,
  CarrierProvider,
} from '../../../../domain/shipping/shipping-provider.js';
import { QUOTE_BY_PROVIDER } from '../../../../domain/shipping/shipping-provider.js';

/** Hãng vận chuyển mô phỏng (GĐ3.4, thay GHN). Mã vận đơn `SIM…`, webhook ký HMAC `x-sim-signature`. */
@Injectable()
export class SimCarrierProvider implements CarrierProvider {
  readonly code = 'SIM' as const;
  readonly label = 'Hãng vận chuyển mô phỏng';
  readonly usesCarrier = true as const;
  readonly quote = QUOTE_BY_PROVIDER.SIM;

  constructor(private readonly config: ConfigService) {}

  // eslint-disable-next-line @typescript-eslint/require-await -- phải trả Promise theo interface hãng vận chuyển
  async createTrackingCode(shipmentId: number, now = new Date()) {
    const ymd = `${String(now.getUTCFullYear()).slice(2)}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
    return `SIM${ymd}${String(shipmentId).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
  }

  private secret() {
    return (
      this.config.get('SHIPPING_SIM_SECRET') ??
      createHmac('sha256', this.config.get('JWT_SECRET'))
        .update('shipping-sim')
        .digest('hex')
    );
  }

  /** Ký như hãng (dùng cho nút mô phỏng). */
  sign(e: CarrierEventKey) {
    return createHmac('sha256', this.secret())
      .update(`${e.trackingCode}|${e.status}|${e.eventKey}`)
      .digest('hex');
  }

  verifyWebhook(e: CarrierEventKey, signature: string | undefined) {
    const expected = Buffer.from(this.sign(e));
    const given = Buffer.from(signature ?? '');
    return expected.length === given.length && timingSafeEqual(expected, given);
  }
}
