import { BadRequestException, Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { ConfigService } from '../../../shared/config/config.service.js';

type VnpayPaymentInput = {
  orderCode: number;
  amount: number;
  description: string;
  ipAddress: string;
};

@Injectable()
export class VnpayPaymentProvider {
  constructor(private readonly config: ConfigService) {}

  createPayment(input: VnpayPaymentInput) {
    const tmnCode = this.config.get('VNPAY_TMN_CODE');
    const secret = this.config.get('VNPAY_HASH_SECRET');
    const returnUrl = this.config.get('VNPAY_RETURN_URL');
    if (!tmnCode || !secret || !returnUrl)
      throw new BadRequestException(
        'VNPAY Sandbox chưa được cấu hình: VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_RETURN_URL.',
      );
    const date = this.vnpDate(new Date());
    const expire = this.vnpDate(new Date(Date.now() + 15 * 60 * 1000));
    // Do not force VNPAYQR: a Sandbox merchant may not have that channel
    // enabled. VNPAY then presents the payment methods available to this TmnCode.
    const params: Record<string, string> = {
      vnp_Amount: String(input.amount * 100),
      vnp_Command: 'pay',
      vnp_CreateDate: date,
      vnp_CurrCode: 'VND',
      vnp_ExpireDate: expire,
      vnp_IpAddr: input.ipAddress,
      vnp_Locale: 'vn',
      vnp_OrderInfo: input.description,
      vnp_OrderType: 'other',
      vnp_ReturnUrl: returnUrl,
      vnp_TmnCode: tmnCode,
      vnp_TxnRef: String(input.orderCode),
      vnp_Version: '2.1.0',
    };
    const sorted = Object.keys(params)
      .sort()
      .map(
        (key) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(params[key]).replace(/%20/g, '+')}`,
      )
      .join('&');
    const hash = createHmac('sha512', secret)
      .update(sorted, 'utf8')
      .digest('hex');
    return {
      providerPaymentId: String(input.orderCode),
      checkoutUrl: `${this.config.get('VNPAY_PAYMENT_URL')}?${sorted}&vnp_SecureHash=${hash}`,
    };
  }

  verify(params: Record<string, string | undefined>) {
    const supplied = params.vnp_SecureHash;
    const secret = this.config.get('VNPAY_HASH_SECRET');
    if (!supplied || !secret) return false;
    const signing = Object.fromEntries(
      Object.entries(params).filter(
        ([key, value]) =>
          key !== 'vnp_SecureHash' &&
          key !== 'vnp_SecureHashType' &&
          value != null,
      ),
    ) as Record<string, string>;
    const sorted = Object.keys(signing)
      .sort()
      .map(
        (key) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(signing[key]).replace(/%20/g, '+')}`,
      )
      .join('&');
    return (
      createHmac('sha512', secret).update(sorted, 'utf8').digest('hex') ===
      supplied
    );
  }

  private vnpDate(value: Date) {
    return value
      .toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
      .replace(/[-: ]/g, '')
      .slice(0, 14);
  }
}
