import {
  BadRequestException,
  ConflictException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { MessageService } from '../../../core/messages/messages.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { lockCheckout } from '../../../common/utils/checkout-lock.js';
import { InventoryService } from '../../../domain/inventory/inventory.service.js';
import { JobRunnerService } from '../../../core/jobs/job-runner.service.js';
import { PricingService } from '../../../domain/pricing/pricing.service.js';
import {
  checkoutItems,
  toCheckoutJson,
  type CheckoutItem,
} from '../../../domain/payments/checkout-snapshot.js';
import type { PaymentMethod } from '../../../../generated/prisma/client.js';
import { ShippingService } from '../../../domain/shipping/shipping.service.js';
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
    method: PaymentMethod = 'VNPAY',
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
            product: true,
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
    const provinceCode = this.shipping.assertProvince(dto.shippingProvinceCode);
    const priceLines = items.map((item) => ({
      key: item.id,
      skuId: item.skuId,
      productId: item.sku.productId,
      shopId: item.sku.product.sellerId ?? 0,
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
    const checkout: CheckoutItem[] = items.map((item) => {
      const priced = pricedByKey.get(item.id)!;
      return {
        productName: item.sku.product.name,
        price: Math.round(priced.finalUnitPrice),
        lineTotal: priced.lineTotal,
        discountAmount: priced.basePrice * priced.quantity - priced.lineTotal,
        image: item.sku.image,
        skuValue: item.sku.value,
        quantity: item.quantity,
        skuId: item.skuId,
      };
    });
    const voucherCodes = quote.shops
      .flatMap((sq) => [sq.voucher?.code, sq.freeship?.code])
      .filter((c): c is string => !!c);
    const intent = await tx.paymentIntent.create({
      data: {
        userId,
        method,
        amount: quote.totals.total,
        checkout: toCheckoutJson({
          items: checkout,
          // báo giá theo shop, dùng khi thanh toán xong để tạo đơn
          quote: {
            shops: quote.shops,
            shippingProvinceCode: provinceCode,
          } as unknown as Prisma.JsonValue,
          shipping: {
            name: dto.shippingName ?? null,
            phone: dto.shippingPhone ?? null,
            address: dto.shippingAddress ?? null,
            provinceCode,
          },
          voucherCodes,
          voucherPromotionId: null,
        }),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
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
      const intent = await tx.paymentIntent.findUnique({ where: { id } });
      // FAILED: giao dịch cũ do IPN thất bại đánh dấu mà chưa từng được trả kho (dữ liệu trước bản sửa).
      if (
        !intent ||
        (intent.status !== 'PENDING' && intent.status !== 'FAILED')
      )
        return;
      // Claim expiry first. The conditional update makes concurrent workers
      // harmless: exactly one transaction can return stock and voucher usage.
      const claimed = await tx.paymentIntent.updateMany({
        where: { id, status: intent.status },
        data: { status: 'EXPIRED' },
      });
      if (claimed.count !== 1) return;
      for (const item of checkoutItems(intent.checkout)) {
        await this.inventory.apply(tx, {
          skuId: item.skuId,
          delta: item.quantity,
          type: 'RELEASE',
          referenceType: 'PAYMENT_INTENT',
          referenceId: id,
          reason,
        });
      }
      await this.pricing.release(tx, { paymentIntentId: id });
      await tx.cartItem.updateMany({
        where: { lockedPaymentIntentId: id },
        data: { lockedPaymentIntentId: null },
      });
    });
  }

  private async expirePending() {
    const expired = await this.prisma.paymentIntent.findMany({
      where: {
        OR: [
          { status: 'PENDING', expiresAt: { lte: new Date() } },
          // Giao dịch FAILED cũ vẫn đang giữ hàng: thu hồi để trả kho và voucher.
          { status: 'FAILED' },
        ],
      },
      select: { id: true },
    });
    for (const item of expired)
      await this.releaseIntent(item.id, 'QR đã hết hạn thanh toán.');
  }
}
