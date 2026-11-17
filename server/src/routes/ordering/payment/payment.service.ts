import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import { CartRepository } from '../../../shared/repositories/cart.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { CreateVnpayPaymentDto } from './dto/payment.dto.js';
import { VnpayGateway } from './gateways/vnpay.gateway.js';
import { PAYMENT_INCLUDE, toPaymentResponse } from './payment.mapper.js';
import { transferContentFor, vietQrImageUrl } from './gateways/vietqr.js';
import { PaymentReservationService } from './payment-reservation.service.js';

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly vnpay: VnpayGateway,
    private readonly cartRepository: CartRepository,
    private readonly reservation: PaymentReservationService,
  ) {}

  async createVnpay(
    dto: CreateVnpayPaymentDto,
    userId: number,
    ipAddress: string,
  ) {
    // Chống tự mua để đẩy lượt bán/đánh giá
    if (await this.cartRepository.hasOwnShopItems(userId, dto.cartItemIds)) {
      throw new BadRequestException(
        'Bạn không thể mua sản phẩm của chính gian hàng mình.',
      );
    }
    const pending = await this.prisma.paymentIntent.findFirst({
      where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: PAYMENT_INCLUDE,
    });
    if (pending) return this.attachProviderPayment(pending, ipAddress);

    const intent = await this.prisma.$transaction((tx) =>
      this.reservation.reserve(tx, dto, userId),
    );
    try {
      return await this.attachProviderPayment(intent, ipAddress);
    } catch (error) {
      await this.reservation.releaseIntent(
        intent.id,
        'Không thể tạo liên kết thanh toán VNPAY.',
      );
      throw error;
    }
  }

  /**
   * Chuyển khoản VietQR vào tài khoản của sàn: giữ hàng giống VNPAY (cùng reserve, cùng hạn 15 phút),
   * nhưng thay vì mở cổng thì hiển thị mã QR có sẵn số tiền + nội dung VDR<mã>. SePay báo tiền vào qua webhook.
   */
  async createVietqr(dto: CreateVnpayPaymentDto, userId: number) {
    this.vietqrConfig(); // báo lỗi cấu hình trước khi giữ hàng
    if (await this.cartRepository.hasOwnShopItems(userId, dto.cartItemIds)) {
      throw new BadRequestException(
        'Bạn không thể mua sản phẩm của chính gian hàng mình.',
      );
    }
    const pending = await this.prisma.paymentIntent.findFirst({
      where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: PAYMENT_INCLUDE,
    });
    if (pending) return toPaymentResponse(await this.attachVietqr(pending));
    const intent = await this.prisma.$transaction((tx) =>
      this.reservation.reserve(tx, dto, userId),
    );
    return toPaymentResponse(await this.attachVietqr(intent));
  }

  private vietqrConfig() {
    const bankBin = this.config.get('VIETQR_ACQ_ID')?.trim();
    const accountNo = this.config.get('VIETQR_ACCOUNT_NUMBER')?.trim();
    const accountName = this.config.get('VIETQR_ACCOUNT_NAME')?.trim();
    if (!bankBin || !/^\d{6}$/.test(bankBin) || !accountNo || !accountName) {
      throw new BadRequestException(
        'Chuyển khoản VietQR chưa được cấu hình: VIETQR_ACQ_ID (6 số), VIETQR_ACCOUNT_NUMBER, VIETQR_ACCOUNT_NAME.',
      );
    }
    return {
      bankBin,
      accountNo,
      accountName,
      template: this.config.get('VIETQR_TEMPLATE'),
    };
  }

  private attachVietqr(
    intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
  ) {
    const cfg = this.vietqrConfig();
    const content = transferContentFor(intent.id);
    return this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: {
        provider: 'vietqr_sepay',
        checkoutUrl: null,
        transferContent: content,
        receivingAccountNo: cfg.accountNo,
        receivingAccountName: cfg.accountName,
        receivingBankBin: cfg.bankBin,
        qrDataUrl: vietQrImageUrl({ ...cfg, amount: intent.amount, content }),
      },
      include: PAYMENT_INCLUDE,
    });
  }

  async findForBuyer(id: number, userId: number) {
    const payment = await this.prisma.paymentIntent.findFirst({
      where: { id, userId },
      include: PAYMENT_INCLUDE,
    });
    if (!payment)
      throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    return toPaymentResponse(payment);
  }

  async refreshCheckout(id: number, userId: number, ipAddress: string) {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { id, userId, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: PAYMENT_INCLUDE,
    });
    if (!intent)
      throw new BadRequestException(
        'Giao dịch không còn hiệu lực để mở lại cổng VNPAY.',
      );
    return this.attachProviderPayment(intent, ipAddress);
  }

  private createProviderPayment(
    intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
    ipAddress: string,
  ) {
    return this.vnpay.createPayment({
      orderCode: intent.id,
      amount: intent.amount,
      description: `Thanh toan don hang DH${intent.id}`,
      ipAddress,
    });
  }

  private async attachProviderPayment(
    intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
    ipAddress: string,
  ) {
    const provider = await this.createProviderPayment(intent, ipAddress);
    return this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: {
        providerPaymentId: provider.providerPaymentId,
        checkoutUrl: provider.checkoutUrl,
        provider: 'vnpay_sandbox',
        qrDataUrl: null,
        transferContent: null,
      },
      include: PAYMENT_INCLUDE,
    });
  }
}
