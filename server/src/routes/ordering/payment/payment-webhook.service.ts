import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '../../../shared/config/config.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { VnpayGateway } from './gateways/vnpay.gateway.js';
import { PAYMENT_INCLUDE, toPaymentResponse } from './payment.mapper.js';
import { parseIntentId, sepayAuthOk } from './gateways/vietqr.js';
import { PaymentConfirmationService } from './payment-confirmation.service.js';

/** Tiếp nhận callback từ cổng: kiểm chữ ký/khóa, đọc dữ liệu rồi chuyển sang luồng xác nhận chung. */
@Injectable()
export class PaymentWebhookService {
  private readonly logger = new Logger(PaymentWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly vnpay: VnpayGateway,
    private readonly confirmation: PaymentConfirmationService,
  ) {}

  /**
   * Webhook SePay: có tiền vào tài khoản. Xác thực API key, chỉ xét giao dịch tiền vào, tìm mã VDR<mã> trong
   * nội dung rồi đi chung luồng xác nhận với VNPAY (chống trùng theo mã giao dịch SePay, đúng số tiền mới tạo đơn).
   * Luôn trả {success: true} cho giao dịch không liên quan để SePay không gửi lại.
   */
  async receiveSepayWebhook(
    authorization: string | undefined,
    body: Record<string, unknown>,
  ) {
    if (!sepayAuthOk(authorization, this.config.get('SEPAY_API_KEY'))) {
      this.logger.warn('[SePay] sai hoặc thiếu API key');
      throw new UnauthorizedException('Invalid API key');
    }
    const str = (v: unknown) =>
      typeof v === 'string' ? v : v == null ? '' : String(v);
    const sepayId = str(body.id);
    const amount = Number(body.transferAmount);
    const intentId = parseIntentId(str(body.code), str(body.content));
    this.logger.log(
      `[SePay] id=${sepayId} type=${str(body.transferType)} amount=${amount} intent=${intentId ?? '-'}`,
    );
    if (str(body.transferType) !== 'in' || !sepayId || !Number.isFinite(amount))
      return { success: true };
    if (!intentId) return { success: true }; // tiền vào không thuộc giao dịch nào của sàn
    const result = await this.confirmation.processWebhook(
      {
        orderCode: intentId,
        amount,
        reference: `sepay-${sepayId}`,
        code: '00',
        accountNumber: str(body.accountNumber),
      },
      'sepay',
    );
    this.logger.log(
      `[SePay] intent=${intentId} -> ${result.RspCode} ${result.Message}`,
    );
    return { success: true };
  }

  async receiveVnpayIpn(query: Record<string, string | undefined>) {
    this.logger.log(
      `[VNPay IPN] received keys=${JSON.stringify(Object.keys(query ?? {}))}`,
    );
    if (!this.vnpay.verify(query)) {
      this.logger.warn('[VNPay IPN] invalid signature');
      return { RspCode: '97', Message: 'Invalid signature' };
    }
    const callback = this.vnpay.parseCallback(query);
    if (!callback) {
      this.logger.warn(
        `[VNPay IPN] invalid request orderCode=${Number(query.vnp_TxnRef)} amount=${Number(query.vnp_Amount) / 100}`,
      );
      return { RspCode: '01', Message: 'Invalid request' };
    }
    try {
      const result = await this.confirmation.processWebhook(
        this.vnpay.toWebhookRow(callback),
        'vnpay_sandbox',
      );
      this.logger.log(
        `[VNPay IPN] intent=${callback.orderCode} rspCode=${result.RspCode} msg=${result.Message}`,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `[VNPay IPN] intent=${callback.orderCode} crashed`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async receiveVnpayReturn(query: Record<string, string | undefined>) {
    if (this.config.get('NODE_ENV') === 'production') {
      return { confirmed: false, reason: 'IPN_REQUIRED' };
    }
    if (!this.vnpay.verify(query)) {
      throw new BadRequestException('Chữ ký phản hồi VNPAY không hợp lệ.');
    }
    const callback = this.vnpay.parseCallback(query);
    if (!callback) {
      throw new BadRequestException('Phản hồi VNPAY không hợp lệ.');
    }
    const result = await this.confirmation.processWebhook(
      this.vnpay.toWebhookRow(callback),
      'vnpay_sandbox',
    );
    return { confirmed: result.RspCode === '00' || result.RspCode === '02' };
  }

  async handleVnpayReturn(query: Record<string, string | undefined>) {
    if (!this.vnpay.verify(query)) {
      throw new BadRequestException('Chữ ký VNPAY không hợp lệ.');
    }
    const callback = this.vnpay.parseCallback(query);
    if (!callback) {
      throw new BadRequestException('Dữ liệu phản hồi từ VNPAY không hợp lệ.');
    }

    if (callback.success) {
      await this.confirmation.processWebhook(
        this.vnpay.toWebhookRow(callback),
        'vnpay_sandbox',
      );
    } else {
      const reason =
        callback.responseCode === '24'
          ? 'Giao dịch đã bị hủy bởi người dùng.'
          : `Thanh toán không thành công (mã phản hồi VNPAY: ${callback.responseCode}).`;
      await this.prisma.paymentIntent.updateMany({
        where: { id: callback.orderCode, status: 'PENDING' },
        data: { failureReason: reason },
      });
    }

    const payment = await this.prisma.paymentIntent.findUnique({
      where: { id: callback.orderCode },
      include: PAYMENT_INCLUDE,
    });
    if (!payment)
      throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    return toPaymentResponse(payment);
  }
}
