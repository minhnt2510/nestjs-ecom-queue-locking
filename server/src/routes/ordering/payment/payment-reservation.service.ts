import {
  BadRequestException,
  ConflictException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import { MessageService } from '../../../shared/messages/index.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { lockCheckout } from '../../../shared/utils/checkout-lock.js';
import { InventoryService } from '../../../shared/inventory/inventory.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PricingService } from '../../../shared/pricing/pricing.service.js';
import { attributionByShop } from '../../../shared/pricing/attribution.js';
import { ShippingService } from '../../../shared/shipping/shipping.service.js';
import { CreateVnpayPaymentDto } from './dto/payment.dto.js';
import { PAYMENT_INCLUDE } from './payment.mapper.js';

/** Giữ hàng cho giao dịch đang chờ thanh toán: tính giá, trừ kho, khóa giỏ; nhả khi hết hạn hoặc lỗi. */
@Injectable()
export class PaymentReservationService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly messages: MessageService,
    private readonly inventory: InventoryService,
    private readonly jobs: JobRunnerService,
    private readonly pricing: PricingService,
    private readonly shipping: ShippingService,
  ) {}

  onModuleInit() {
    if (
      this.config.get('NODE_ENV') === 'production' &&
      !this.config.get('PAYMENT_EXPIRY_WORKER')
    )
      return;
    // GĐ1.2: hết hạn giữ hàng chạy như job định kỳ mỗi phút trên hàng đợi PostgreSQL;
    // nhiều instance cùng chạy cũng chỉ một job mỗi phút (dedupeKey theo khung thời gian).
    this.jobs.registerRecurring('payment:expire-pending', 60_000, () =>
      this.expirePending(),
    );
  }

  async reserve(
    tx: Prisma.TransactionClient,
    dto: CreateVnpayPaymentDto,
    userId: number,
  ) {
    // Cùng khóa với checkout COD: hai luồng không giữ/trừ chồng cùng một giỏ.
    await lockCheckout(tx, userId);
    const existing = await tx.paymentIntent.findFirst({
      where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } },
    });
    if (existing)
      throw new BadRequestException(
        'Bạn đang có một giao dịch thanh toán VNPAY chưa hoàn tất.',
      );
    // Migration from the previous payment baseline could leave a lock behind
    // after expiry. Remove only terminal-intent locks before reserving again.
    await tx.cartItem.updateMany({
      where: {
        id: { in: dto.cartItemIds },
        lockedPayment: {
          status: {
            in: ['PAID', 'EXPIRED', 'FAILED', 'REFUND_REQUIRED', 'REFUNDED'],
          },
        },
      },
      data: { lockedPaymentIntentId: null },
    });
    const items = await tx.cartItem.findMany({
      where: { id: { in: dto.cartItemIds }, userId },
      include: {
        sku: {
          include: {
            product: {
              include: { translations: { where: { deletedAt: null } } },
            },
          },
        },
      },
    });
    if (items.length !== dto.cartItemIds.length)
      throw new BadRequestException(this.messages.t('cartItemNotFound'));
    for (const item of items) {
      if (item.sku.deletedAt || item.sku.product.deletedAt)
        throw new BadRequestException(
          'Sản phẩm hoặc phiên bản đã ngừng bán. Vui lòng cập nhật giỏ hàng.',
        );
      if (item.quantity > item.sku.stock)
        throw new BadRequestException(this.messages.t('insufficientStock'));
    }
    // GĐ2: cùng PricingService với giỏ hàng và COD.
    const codes = [
      ...(dto.voucherCodes ?? []),
      ...(dto.voucherCode ? [dto.voucherCode.toUpperCase()] : []),
    ];
    // GĐ3: phí ship theo tỉnh nhận + cân nặng, cùng cách tính với giỏ hàng và COD.
    const provinceCode = await this.shipping.assertProvince(
      dto.shippingProvinceCode,
    );
    const priceLines = items.map((item) => ({
      key: item.id,
      skuId: item.skuId,
      productId: item.sku.productId,
      shopId: item.sku.product.createdById ?? 0,
      basePrice: item.sku.price,
      quantity: item.quantity,
    }));
    const ship = await this.shipping.quoteForLines(
      tx,
      priceLines,
      provinceCode,
    );
    const quote = await this.pricing.quote(
      tx,
      userId,
      priceLines,
      codes,
      new Date(),
      ship.feeByShop,
    );
    this.pricing.assertNoVoucherErrors(quote);
    this.pricing.assertExpectedTotal(quote, dto.expectedTotal);
    const pricedByKey = new Map(quote.lines.map((l) => [l.key, l]));
    const snapshots = items.map((item) => {
      const priced = pricedByKey.get(item.id)!;
      return {
        productName: item.sku.product.translations[0]?.name ?? '',
        price: Math.round(priced.finalUnitPrice),
        lineTotal: priced.lineTotal,
        discountAmount: priced.basePrice * priced.quantity - priced.lineTotal,
        images: item.sku.images as Prisma.InputJsonValue,
        skuValue: item.sku.value,
        quantity: item.quantity,
        skuId: item.skuId,
      };
    });
    const appliedCodes = quote.shops
      .flatMap((sq) => [sq.voucher?.code, sq.freeship?.code])
      .filter(Boolean)
      .join(',');
    const intent = await tx.paymentIntent.create({
      data: {
        userId,
        amount: quote.totals.total,
        // voucherPromotionId để trống: lượt voucher GĐ2 giữ/trả qua PromotionRedemption.
        voucherCode: appliedCodes || null,
        voucherPromotionId: null,
        pricing: {
          shops: quote.shops,
          shippingProvinceCode: provinceCode,
          // GĐ7.6/7.8: quy kết bài đăng + khuyến mãi theo shop, dùng khi IPN tạo đơn
          attribution: attributionByShop(
            quote,
            items.map((item) => ({
              shopId: item.sku.product.createdById ?? 0,
              refPostId: item.refPostId,
              updatedAt: item.updatedAt,
            })),
          ),
        } as unknown as Prisma.InputJsonValue,
        shippingName: dto.shippingName,
        shippingPhone: dto.shippingPhone,
        shippingAddress: dto.shippingAddress,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        items: { create: snapshots },
      },
      include: PAYMENT_INCLUDE,
    });
    // Khóa các dòng giỏ cho giao dịch; dòng đã bị giao dịch khác giữ thì hủy cả lần đặt.
    const locked = await tx.cartItem.updateMany({
      where: {
        id: { in: items.map((item) => item.id) },
        lockedPaymentIntentId: null,
      },
      data: { lockedPaymentIntentId: intent.id },
    });
    if (locked.count !== items.length)
      throw new ConflictException(
        'Sản phẩm trong giỏ đang được giữ cho một giao dịch khác.',
      );
    // Giữ suất flash sale và lượt voucher cho giao dịch (RESERVED); hết hạn thì trả.
    await this.pricing.reserve(tx, quote, userId, {
      paymentIntentId: intent.id,
    });
    // Giữ hàng qua sổ kho (RESERVE theo giao dịch); thiếu tồn thì rollback cả giao dịch.
    for (const item of items) {
      await this.inventory.apply(tx, {
        skuId: item.skuId,
        delta: -item.quantity,
        type: 'RESERVE',
        referenceType: 'PAYMENT_INTENT',
        referenceId: intent.id,
        actorId: userId,
        reason: 'Giữ hàng chờ thanh toán VNPAY',
      });
    }
    return intent;
  }

  async releaseIntent(id: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const intent = await tx.paymentIntent.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!intent || intent.status !== 'PENDING') return;
      // Claim expiry first. The conditional update makes concurrent workers
      // harmless: exactly one transaction can return stock and voucher usage.
      const claimed = await tx.paymentIntent.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'EXPIRED', failureReason: reason },
      });
      if (claimed.count !== 1) return;
      for (const item of intent.items) {
        await this.inventory.apply(tx, {
          skuId: item.skuId,
          delta: item.quantity,
          type: 'RELEASE',
          referenceType: 'PAYMENT_INTENT',
          referenceId: id,
          reason,
        });
      }
      if (intent.voucherPromotionId)
        await tx.promotion.update({
          where: { id: intent.voucherPromotionId },
          data: { usedCount: { decrement: 1 } },
        });
      await this.pricing.release(tx, { paymentIntentId: id });
      await tx.cartItem.updateMany({
        where: { lockedPaymentIntentId: id },
        data: { lockedPaymentIntentId: null },
      });
    });
  }

  private async expirePending() {
    const expired = await this.prisma.paymentIntent.findMany({
      where: { status: 'PENDING', expiresAt: { lte: new Date() } },
      select: { id: true },
    });
    for (const item of expired)
      await this.releaseIntent(item.id, 'QR đã hết hạn thanh toán.');
  }
}
