import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ActorType,
  Prisma,
  PaymentIntentStatus,
} from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import { MailService } from '../../../shared/services/mail.service.js';
import { MessageService } from '../../../shared/messages/index.js';
import { CartRepository } from '../../../shared/repositories/cart.repository.js';
import { PromotionRepository } from '../../../shared/repositories/promotion.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { lockCheckout } from '../../../shared/utils/checkout-lock.js';
import { InventoryService } from '../../../shared/inventory/inventory.service.js';
import { DomainEventsService } from '../../../shared/events/domain-events.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PricingService } from '../../../shared/pricing/pricing.service.js';
import type { PricedShop } from '../../../shared/pricing/pricing.core.js';
import {
  attributionByShop,
  type AttributionByShop,
} from '../../../shared/pricing/attribution.js';
import { ShippingService } from '../../../shared/shipping/shipping.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { CreateVnpayPaymentDto } from './dto/payment.dto.js';
import { VnpayPaymentProvider } from './vnpay-payment.provider.js';
import { lineAmount } from '../../../shared/utils/money.js';
import { intentStateAfterRefunds, orderRefundAmount } from './refund-plan.js';
import {
  isPlatformPaid,
  parseIntentId,
  PLATFORM_PAID_METHODS,
  sepayAuthOk,
  transferContentFor,
  vietQrImageUrl,
} from './vietqr.js';

const PAYMENT_INCLUDE = {
  items: true,
  orders: { select: { id: true } },
} satisfies Prisma.PaymentIntentInclude;

type WebhookRow = {
  orderCode?: number | string;
  amount?: number | string;
  reference?: string;
  code?: string;
  desc?: string;
  accountNumber?: number | string;
};

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentService.name);
  private expiryTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly promotions: PromotionRepository,
    private readonly config: ConfigService,
    private readonly notification: NotificationService,
    private readonly mail: MailService,
    private readonly messages: MessageService,
    private readonly vnpayProvider: VnpayPaymentProvider,
    private readonly inventory: InventoryService,
    private readonly events: DomainEventsService,
    private readonly jobs: JobRunnerService,
    private readonly pricing: PricingService,
    private readonly shipping: ShippingService,
    private readonly cartRepository: CartRepository,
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

  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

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
      this.reserve(tx, dto, userId),
    );
    try {
      return await this.attachProviderPayment(intent, ipAddress);
    } catch (error) {
      await this.releaseIntent(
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
    if (pending) return this.toResponse(await this.attachVietqr(pending));
    const intent = await this.prisma.$transaction((tx) =>
      this.reserve(tx, dto, userId),
    );
    return this.toResponse(await this.attachVietqr(intent));
  }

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
    const result = await this.processWebhook(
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
    return this.toResponse(payment);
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

  async findManage(status?: string) {
    const where =
      status &&
      Object.values(PaymentIntentStatus).includes(status as PaymentIntentStatus)
        ? { status: status as PaymentIntentStatus }
        : {};
    const rows = await this.prisma.paymentIntent.findMany({
      where,
      include: {
        ...PAYMENT_INCLUDE,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const refunds = await this.orderRefunds(
      rows.flatMap((row) => row.orders.map((o) => o.id)),
    );
    return rows.map((row) => ({
      ...this.toResponse(row),
      ...this.refundSummary(row, refunds),
    }));
  }

  /**
   * Admin xác nhận đã hoàn tiền qua VNPAY. Giao dịch nhiều shop: chỉ các khoản hoàn cấp đơn đang chờ
   * (đơn bị hủy/trả) được đánh dấu đã chuyển; các đơn còn lại vẫn chạy nên giao dịch quay về PAID.
   * Giao dịch không có khoản hoàn cấp đơn (thanh toán đến sau khi QR hết hạn, dữ liệu cũ) → hoàn cả giao dịch.
   */
  async markRefunded(id: number, note: string, reviewerId: number) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${id} FOR UPDATE`;
      const payment = await tx.paymentIntent.findUnique({
        where: { id },
        include: { orders: { select: { id: true } } },
      });
      if (!payment)
        throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
      if (payment.status !== 'REFUND_REQUIRED') {
        throw new BadRequestException(
          'Giao dịch này không ở trạng thái chờ hoàn tiền.',
        );
      }
      const orderIds = payment.orders.map((o) => o.id);
      const now = new Date();
      const pending = orderIds.length
        ? await tx.refundRecord.findMany({
            where: {
              orderId: { in: orderIds },
              returnId: null,
              method: { in: [...PLATFORM_PAID_METHODS] },
              status: 'PENDING',
            },
          })
        : [];
      if (pending.length) {
        await tx.refundRecord.updateMany({
          where: { id: { in: pending.map((r) => r.id) }, status: 'PENDING' },
          data: { status: 'COMPLETED', paidAt: now, paidById: reviewerId },
        });
      }
      const done = pending.length
        ? await tx.refundRecord.findMany({
            where: {
              orderId: { in: orderIds },
              returnId: null,
              method: { in: [...PLATFORM_PAID_METHODS] },
              status: 'COMPLETED',
            },
            select: { orderId: true },
          })
        : [];
      // Không có khoản hoàn cấp đơn nào: luồng cũ, hoàn cả giao dịch.
      const next = pending.length
        ? intentStateAfterRefunds({
            orderIds,
            fullyRefundedOrderIds: done.map((r) => r.orderId),
            pendingCount: 0,
          })
        : 'REFUNDED';
      await tx.paymentIntent.update({
        where: { id },
        data: {
          status: next,
          refundedAt: now,
          refundReviewedById: reviewerId,
          refundNote: note,
        },
      });
    });
    const row = await this.prisma.paymentIntent.findUniqueOrThrow({
      where: { id },
      include: PAYMENT_INCLUDE,
    });
    const refunds = await this.orderRefunds(row.orders.map((o) => o.id));
    return { ...this.toResponse(row), ...this.refundSummary(row, refunds) };
  }

  async receiveVnpayIpn(query: Record<string, string | undefined>) {
    this.logger.log(
      `[VNPay IPN] received keys=${JSON.stringify(Object.keys(query ?? {}))}`,
    );
    if (!this.vnpayProvider.verify(query)) {
      this.logger.warn('[VNPay IPN] invalid signature');
      return { RspCode: '97', Message: 'Invalid signature' };
    }
    const orderCode = Number(query.vnp_TxnRef);
    const amount = Number(query.vnp_Amount) / 100;
    if (
      !Number.isInteger(orderCode) ||
      !Number.isInteger(amount) ||
      !query.vnp_TransactionNo
    ) {
      this.logger.warn(
        `[VNPay IPN] invalid request orderCode=${orderCode} amount=${amount}`,
      );
      return { RspCode: '01', Message: 'Invalid request' };
    }
    try {
      const result = await this.processWebhook(
        {
          orderCode,
          amount,
          reference: query.vnp_TransactionNo,
          code:
            query.vnp_ResponseCode === '00' &&
            query.vnp_TransactionStatus === '00'
              ? '00'
              : (query.vnp_ResponseCode ?? '99'),
          accountNumber: '',
        },
        'vnpay_sandbox',
      );
      this.logger.log(
        `[VNPay IPN] intent=${orderCode} rspCode=${result.RspCode} msg=${result.Message}`,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `[VNPay IPN] intent=${orderCode} crashed`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async receiveVnpayReturn(query: Record<string, string | undefined>) {
    if (this.config.get('NODE_ENV') === 'production') {
      return { confirmed: false, reason: 'IPN_REQUIRED' };
    }
    if (!this.vnpayProvider.verify(query)) {
      throw new BadRequestException('Chữ ký phản hồi VNPAY không hợp lệ.');
    }
    const orderCode = Number(query.vnp_TxnRef);
    const amount = Number(query.vnp_Amount) / 100;
    if (
      !Number.isInteger(orderCode) ||
      !Number.isInteger(amount) ||
      !query.vnp_TransactionNo
    ) {
      throw new BadRequestException('Phản hồi VNPAY không hợp lệ.');
    }
    const result = await this.processWebhook(
      {
        orderCode,
        amount,
        reference: query.vnp_TransactionNo,
        code:
          query.vnp_ResponseCode === '00' &&
          query.vnp_TransactionStatus === '00'
            ? '00'
            : (query.vnp_ResponseCode ?? '99'),
        accountNumber: '',
      },
      'vnpay_sandbox',
    );
    return { confirmed: result.RspCode === '00' || result.RspCode === '02' };
  }

  async handleVnpayReturn(query: Record<string, string | undefined>) {
    if (!this.vnpayProvider.verify(query)) {
      throw new BadRequestException('Chữ ký VNPAY không hợp lệ.');
    }
    const orderCode = Number(query.vnp_TxnRef);
    const amount = Number(query.vnp_Amount) / 100;
    if (
      !Number.isInteger(orderCode) ||
      !Number.isInteger(amount) ||
      !query.vnp_TransactionNo
    ) {
      throw new BadRequestException('Dữ liệu phản hồi từ VNPAY không hợp lệ.');
    }

    const isSuccess =
      query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00';
    if (isSuccess) {
      await this.processWebhook(
        {
          orderCode,
          amount,
          reference: query.vnp_TransactionNo,
          code: '00',
          accountNumber: '',
        },
        'vnpay_sandbox',
      );
    } else {
      const reason =
        query.vnp_ResponseCode === '24'
          ? 'Giao dịch đã bị hủy bởi người dùng.'
          : `Thanh toán không thành công (mã phản hồi VNPAY: ${query.vnp_ResponseCode}).`;
      await this.prisma.paymentIntent.updateMany({
        where: { id: orderCode, status: 'PENDING' },
        data: { failureReason: reason },
      });
    }

    const payment = await this.prisma.paymentIntent.findUnique({
      where: { id: orderCode },
      include: PAYMENT_INCLUDE,
    });
    if (!payment)
      throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    return this.toResponse(payment);
  }

  /**
   * Đơn VNPAY bị hủy/trả: ghi một khoản hoàn cho riêng đơn đó (RefundRecord, method VNPAY) và đưa giao dịch
   * vào hàng đợi hoàn tiền của admin. Trước đây cả giao dịch bị đánh dấu chờ hoàn, nên hủy 1 đơn trong
   * giỏ nhiều shop sẽ làm admin hoàn luôn tiền của các đơn shop khác vẫn đang giao.
   * Idempotent: gọi lại cho cùng đơn không tạo thêm khoản hoàn.
   */
  async requireRefundForOrder(orderId: number, reason: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        totalAmount: true,
        paymentMethod: true,
        paymentIntentId: true,
      },
    });
    if (!order?.paymentIntentId || !isPlatformPaid(order.paymentMethod)) return;
    const intentId = order.paymentIntentId;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${intentId} FOR UPDATE`;
      const intent = await tx.paymentIntent.findUnique({
        where: { id: intentId },
        select: { status: true },
      });
      // Chỉ giao dịch đã nhận tiền mới có gì để hoàn.
      if (
        !intent ||
        (intent.status !== 'PAID' && intent.status !== 'REFUND_REQUIRED')
      )
        return;
      const existing = await tx.refundRecord.findFirst({
        where: { orderId, returnId: null, method: order.paymentMethod },
      });
      if (existing) return;
      const recorded = await tx.refundRecord.aggregate({
        where: { orderId },
        _sum: { amount: true },
      });
      const amount = orderRefundAmount(
        order.totalAmount,
        recorded._sum.amount ?? 0,
      );
      if (amount <= 0) return;
      await tx.refundRecord.create({
        data: {
          orderId,
          amount,
          method: order.paymentMethod,
          status: 'PENDING',
          note: `Đơn #${orderId}: ${reason}`,
        },
      });
      await tx.paymentIntent.update({
        where: { id: intentId },
        data: { status: 'REFUND_REQUIRED', failureReason: reason },
      });
    });
  }

  /** Khoản hoàn cấp đơn (không gắn yêu cầu trả hàng) của các đơn VNPAY. */
  private orderRefunds(orderIds: number[]) {
    if (!orderIds.length)
      return Promise.resolve(
        [] as Array<{ orderId: number; amount: number; status: string }>,
      );
    return this.prisma.refundRecord.findMany({
      where: {
        orderId: { in: orderIds },
        returnId: null,
        method: { in: [...PLATFORM_PAID_METHODS] },
      },
      select: { orderId: true, amount: true, status: true },
    });
  }

  /** Số tiền admin cần hoàn lúc này và số đã hoàn của một giao dịch. */
  private refundSummary(
    row: {
      status: PaymentIntentStatus;
      amount: number;
      receivedAmount: number | null;
      orders: Array<{ id: number }>;
    },
    refunds: Array<{ orderId: number; amount: number; status: string }>,
  ) {
    const ids = new Set(row.orders.map((o) => o.id));
    const mine = refunds.filter((r) => ids.has(r.orderId));
    const sum = (status: string) =>
      mine.filter((r) => r.status === status).reduce((s, r) => s + r.amount, 0);
    const pending = sum('PENDING');
    const done = sum('COMPLETED');
    const whole = row.receivedAmount ?? row.amount;
    return {
      // Không có khoản hoàn cấp đơn (thanh toán trễ sau hết hạn, dữ liệu cũ): hoàn cả giao dịch.
      refundAmount:
        row.status === 'REFUND_REQUIRED' ? (mine.length ? pending : whole) : 0,
      refundedAmount: row.status === 'REFUNDED' && !mine.length ? whole : done,
      refundOrderIds: mine
        .filter((r) => r.status === 'PENDING')
        .map((r) => r.orderId),
    };
  }

  private async reserve(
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
    await tx.paymentCartLock.deleteMany({
      where: {
        cartItemId: { in: dto.cartItemIds },
        paymentIntent: {
          status: {
            in: ['PAID', 'EXPIRED', 'FAILED', 'REFUND_REQUIRED', 'REFUNDED'],
          },
        },
      },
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
              refCuratorId: item.refCuratorId,
              updatedAt: item.updatedAt,
            })),
          ),
        } as unknown as Prisma.InputJsonValue,
        shippingName: dto.shippingName,
        shippingPhone: dto.shippingPhone,
        shippingAddress: dto.shippingAddress,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        items: { create: snapshots },
        cartLocks: { create: items.map((item) => ({ cartItemId: item.id })) },
      },
      include: PAYMENT_INCLUDE,
    });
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

  private createProviderPayment(
    intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>,
    ipAddress: string,
  ) {
    return this.vnpayProvider.createPayment({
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

  private async processWebhook(
    row: WebhookRow,
    provider = 'vnpay_sandbox',
  ): Promise<{ RspCode: string; Message: string }> {
    const id = Number(row.orderCode);
    if (!Number.isInteger(id) || !row.reference)
      return { RspCode: '01', Message: 'Invalid request' };
    const reference = row.reference;
    return this.prisma.$transaction(async (tx) => {
      const intent = await tx.paymentIntent.findUnique({
        where: { id },
        include: { items: true, orders: true },
      });
      const eventExists = await tx.paymentEvent.findUnique({
        where: { provider_reference: { provider, reference } },
      });
      if (eventExists)
        return { RspCode: '02', Message: 'Order already confirmed' };
      const accepted = Boolean(
        intent &&
        !intent.bankReference &&
        row.code === '00' &&
        Number(row.amount) === intent.amount,
      );
      await tx.paymentEvent.create({
        data: {
          paymentIntentId: intent?.id,
          provider,
          reference,
          eventType: 'PAYMENT_CALLBACK',
          accepted,
          payload: {
            orderCode: row.orderCode,
            amount: row.amount,
            code: row.code,
            accountNumber: row.accountNumber,
          },
        },
      });
      if (!intent) return { RspCode: '01', Message: 'Order not found' };
      if (Number(row.amount) !== intent.amount)
        return { RspCode: '04', Message: 'Invalid amount' };
      if (!accepted) {
        // Persist the bank's reason so the FE can show it instead of polling forever.
        if (intent.status === 'PENDING') {
          await tx.paymentIntent.update({
            where: { id },
            data: {
              status: 'FAILED',
              bankReference: reference,
              receivedAmount: Number(row.amount),
              failureReason: this.describeVnpayFailure(
                row.code,
                row.reference ?? '',
              ),
            },
          });
        }
        return { RspCode: '00', Message: 'Confirm Success' };
      }
      if (intent.status === 'EXPIRED') {
        await tx.paymentIntent.update({
          where: { id },
          data: {
            status: 'REFUND_REQUIRED',
            bankReference: reference,
            receivedAmount: Number(row.amount),
            failureReason: 'Thanh toán nhận sau khi QR hết hạn.',
          },
        });
        return { RspCode: '00', Message: 'Confirm Success' };
      }
      if (intent.status !== 'PENDING')
        return { RspCode: '02', Message: 'Order already confirmed' };

      const method = provider === 'sepay' ? 'VIETQR' : 'VNPAY';
      const methodLabel =
        method === 'VIETQR' ? 'chuyển khoản VietQR (SePay)' : 'VNPAY IPN';
      // Tách sub-orders theo từng shop/seller
      const skuIds = intent.items.map((item) => item.skuId);
      const skus = await tx.sKU.findMany({
        where: { id: { in: skuIds } },
        select: { id: true, product: { select: { createdById: true } } },
      });
      const shopBySkuId = new Map(
        skus.map((s) => [s.id, s.product.createdById ?? null]),
      );

      const itemsByShop = new Map<number | null, typeof intent.items>();
      for (const item of intent.items) {
        const shopId = shopBySkuId.get(item.skuId) ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<{ id: number; sellerId: number | null }> = [];
      const intentPricing = intent.pricing as {
        shops?: PricedShop[];
        shippingProvinceCode?: string;
        attribution?: AttributionByShop;
      } | null;
      const pricedShops = intentPricing?.shops ?? [];
      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const sq = pricedShops.find((p) => p.shopId === (shopId ?? 0));
        const shopCodes = [sq?.voucher?.code, sq?.freeship?.code]
          .filter(Boolean)
          .join(',');
        const net = shopItems.reduce((sum, item) => sum + lineAmount(item), 0);
        const order = await tx.order.create({
          data: {
            userId: intent.userId,
            createdById: shopId,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: method,
            voucherCode: sq ? shopCodes || null : intent.voucherCode,
            // Giao dịch tạo trước GĐ2 không có pricing: tính lại tổng từ dòng hàng.
            itemsSubtotal:
              sq?.itemsSubtotal ??
              shopItems.reduce(
                (sum, item) => sum + lineAmount(item) + item.discountAmount,
                0,
              ),
            productDiscount:
              sq?.productDiscount ??
              Math.round(
                shopItems.reduce((sum, item) => sum + item.discountAmount, 0),
              ),
            comboDiscount: sq?.comboDiscount ?? 0,
            voucherDiscount: sq?.voucherDiscount ?? 0,
            shippingFee: sq?.shippingFee ?? 0,
            shippingDiscount: sq?.shippingDiscount ?? 0,
            totalAmount: sq?.total ?? net,
            shippingName: intent.shippingName,
            shippingPhone: intent.shippingPhone,
            shippingAddress: intent.shippingAddress,
            shippingProvinceCode: intentPricing?.shippingProvinceCode ?? null,
            refPostId:
              intentPricing?.attribution?.[String(shopId ?? 0)]?.refPostId ??
              null,
            refCuratorId:
              intentPricing?.attribution?.[String(shopId ?? 0)]?.refCuratorId ??
              null,
            promotionIds:
              intentPricing?.attribution?.[String(shopId ?? 0)]?.promotionIds ??
              [],
            paymentIntentId: intent.id,
            snapshots: {
              create: shopItems.map((item) => ({
                productName: item.productName,
                price: item.price,
                lineTotal: lineAmount(item),
                discountAmount: item.discountAmount,
                images: item.images as Prisma.InputJsonValue,
                skuValue: item.skuValue,
                quantity: item.quantity,
                skuId: item.skuId,
              })),
            },
            history: {
              create: {
                newStatus: 'PENDING_CONFIRMATION',
                actorType: ActorType.SYSTEM,
                note: `${methodLabel} xác nhận thanh toán thành công.`,
              },
            },
          },
        });
        createdOrders.push({ id: order.id, sellerId: shopId });
        await this.events.emit(tx, {
          type: 'ORDER_CREATED',
          aggregateType: 'ORDER',
          aggregateId: order.id,
          shopId,
          payload: {
            paymentMethod: method,
            buyerId: intent.userId,
            paymentIntentId: intent.id,
          },
        });
      }

      await tx.cartItem.deleteMany({
        where: {
          id: {
            in: (
              await tx.paymentCartLock.findMany({
                where: { paymentIntentId: intent.id },
                select: { cartItemId: true },
              })
            ).map((lock) => lock.cartItemId),
          },
        },
      });
      await tx.paymentIntent.update({
        where: { id },
        data: {
          status: 'PAID',
          bankReference: reference,
          receivedAmount: Number(row.amount),
        },
      });
      // GĐ2: lượt voucher/suất flash sale đang giữ chuyển thành đã dùng, gắn vào đơn theo shop.
      await this.pricing.confirmIntent(
        tx,
        intent.id,
        new Map(createdOrders.map((o) => [o.sellerId ?? 0, o.id])),
      );
      void this.afterPayment(
        createdOrders,
        intent.userId,
        intent.items,
        method,
      );
      return { RspCode: '00', Message: 'Confirm Success' };
    });
  }

  private async afterPayment(
    orders: Array<{ id: number; sellerId: number | null }>,
    userId: number,
    items: Array<{
      productName: string;
      price: number;
      quantity: number;
      lineTotal?: number;
      skuId: number;
      skuValue: string;
    }>,
    method: 'VNPAY' | 'VIETQR' = 'VNPAY',
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    if (user && orders.length > 0) {
      void this.mail.sendOrderConfirmationEmail(user.email, {
        name: user.name,
        orderId: orders[0].id,
        items,
        total: items.reduce((sum, item) => sum + lineAmount(item), 0),
      });
    }
    for (const order of orders) {
      if (order.sellerId != null) {
        void this.notification.notifyShop(order.sellerId, {
          type: 'ORDER',
          title: 'Đơn hàng mới đã thanh toán',
          message: `Đơn hàng #${order.id} đã thanh toán qua ${method === 'VIETQR' ? 'chuyển khoản VietQR' : 'VNPAY'}.`,
          referenceId: order.id,
          referenceType: 'ORDER',
        });
      }
    }
  }

  private async expirePending() {
    const expired = await this.prisma.paymentIntent.findMany({
      where: { status: 'PENDING', expiresAt: { lte: new Date() } },
      select: { id: true },
    });
    for (const item of expired)
      await this.releaseIntent(item.id, 'QR đã hết hạn thanh toán.');
  }

  private describeVnpayFailure(
    code: string | undefined,
    reference: string,
  ): string {
    const map: Record<string, string> = {
      '07': 'Trừ tiền thành công nhưng giao dịch bị nghi ngờ (liên quan tới gian lận, vi phạm pháp luật).',
      '09': 'Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking.',
      '10': 'Xác thực thông tin thẻ/tài khoản không đúng quá 3 lần.',
      '11': 'Đã hết hạn chờ thanh toán. Vui lòng thực hiện lại giao dịch.',
      '12': 'Thẻ/Tài khoản bị khóa.',
      '13': 'Sai mật khẩu xác thực giao dịch (OTP).',
      '24': 'Khách hàng hủy giao dịch.',
      '51': 'Tài khoản không đủ số dư.',
      '65': 'Tài khoản đã vượt quá hạn mức giao dịch trong ngày.',
      '75': 'Ngân hàng đang bảo trì.',
      '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
      '99': 'Lỗi không xác định từ cổng thanh toán.',
    };
    const reason =
      code && map[code]
        ? map[code]
        : `VNPay từ chối giao dịch (mã ${code ?? 'không rõ'}).`;
    return `${reason} Mã tham chiếu: ${reference}.`;
  }

  private async releaseIntent(id: number, reason: string) {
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
      await tx.paymentCartLock.deleteMany({ where: { paymentIntentId: id } });
    });
  }

  private toResponse(payment: {
    id: number;
    status: PaymentIntentStatus;
    amount: number;
    expiresAt: Date;
    checkoutUrl: string | null;
    qrDataUrl?: string | null;
    transferContent?: string | null;
    receivingAccountNo?: string | null;
    receivingAccountName?: string | null;
    receivingBankBin?: string | null;
    failureReason: string | null;
    items: unknown[];
    orders?: Array<{ id: number }> | null;
  }) {
    return {
      id: payment.id,
      status: payment.status,
      amount: payment.amount,
      expiresAt: payment.expiresAt,
      checkoutUrl: payment.checkoutUrl,
      qrDataUrl: payment.qrDataUrl ?? null,
      transferContent: payment.transferContent ?? null,
      receivingAccountNo: payment.receivingAccountNo ?? null,
      receivingAccountName: payment.receivingAccountName ?? null,
      receivingBankBin: payment.receivingBankBin ?? null,
      orderId: payment.orders?.[0]?.id ?? null,
      orderIds: payment.orders?.map((o) => o.id) ?? [],
      failureReason: payment.failureReason,
      items: payment.items,
    };
  }
}
