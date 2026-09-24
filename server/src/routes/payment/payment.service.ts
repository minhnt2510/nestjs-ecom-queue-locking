import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ActorType, Prisma, PaymentIntentStatus } from '../../../generated/prisma/client.js';
import { ConfigService } from '../../shared/config/config.service.js';
import { MailService } from '../../shared/services/mail.service.js';
import { MessageService } from '../../shared/messages/index.js';
import { PromotionRepository } from '../../shared/repositories/promotion.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { CreateVnpayPaymentDto } from './dto/payment.dto.js';
import { VnpayPaymentProvider } from './vnpay-payment.provider.js';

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
  ) {}

  onModuleInit() {
    if (this.config.get('NODE_ENV') === 'production' && !this.config.get('PAYMENT_EXPIRY_WORKER')) return;
    this.expiryTimer = setInterval(() => void this.expirePending(), 60_000);
    void this.expirePending();
  }

  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async createVnpay(dto: CreateVnpayPaymentDto, userId: number, ipAddress: string) {
    const pending = await this.prisma.paymentIntent.findFirst({
      where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: PAYMENT_INCLUDE,
    });
    if (pending) return this.attachProviderPayment(pending, ipAddress);

    const intent = await this.prisma.$transaction((tx) => this.reserve(tx, dto, userId));
    try {
      return await this.attachProviderPayment(intent, ipAddress);
    } catch (error) {
      await this.releaseIntent(intent.id, 'Không thể tạo liên kết thanh toán VNPAY.');
      throw error;
    }
  }

  async findForBuyer(id: number, userId: number) {
    const payment = await this.prisma.paymentIntent.findFirst({
      where: { id, userId }, include: PAYMENT_INCLUDE,
    });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    return this.toResponse(payment);
  }

  async refreshCheckout(id: number, userId: number, ipAddress: string) {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { id, userId, status: 'PENDING', expiresAt: { gt: new Date() } },
      include: PAYMENT_INCLUDE,
    });
    if (!intent) throw new BadRequestException('Giao dịch không còn hiệu lực để mở lại cổng VNPAY.');
    return this.attachProviderPayment(intent, ipAddress);
  }

  async findManage(status?: string) {
    const where = status && Object.values(PaymentIntentStatus).includes(status as PaymentIntentStatus)
      ? { status: status as PaymentIntentStatus } : {};
    const rows = await this.prisma.paymentIntent.findMany({
      where, include: { ...PAYMENT_INCLUDE, user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' }, take: 100,
    });
    return rows.map((row) => this.toResponse(row));
  }

  async markRefunded(id: number, note: string, reviewerId: number) {
    const payment = await this.prisma.paymentIntent.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    if (payment.status !== 'REFUND_REQUIRED') {
      throw new BadRequestException('Giao dịch này không ở trạng thái chờ hoàn tiền.');
    }
    return this.prisma.paymentIntent.update({
      where: { id }, data: { status: 'REFUNDED', refundedAt: new Date(), refundReviewedById: reviewerId, refundNote: note }, include: PAYMENT_INCLUDE,
    });
  }

  async receiveVnpayIpn(query: Record<string, string | undefined>) {
    this.logger.log(`[VNPay IPN] received keys=${JSON.stringify(Object.keys(query ?? {}))}`);
    if (!this.vnpayProvider.verify(query)) {
      this.logger.warn('[VNPay IPN] invalid signature');
      return { RspCode: '97', Message: 'Invalid signature' };
    }
    const orderCode = Number(query.vnp_TxnRef);
    const amount = Number(query.vnp_Amount) / 100;
    if (!Number.isInteger(orderCode) || !Number.isInteger(amount) || !query.vnp_TransactionNo) {
      this.logger.warn(`[VNPay IPN] invalid request orderCode=${orderCode} amount=${amount}`);
      return { RspCode: '01', Message: 'Invalid request' };
    }
    try {
      const result = await this.processWebhook({
        orderCode,
        amount,
        reference: query.vnp_TransactionNo,
        code: query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00' ? '00' : (query.vnp_ResponseCode ?? '99'),
        accountNumber: '',
      }, 'vnpay_sandbox');
      this.logger.log(`[VNPay IPN] intent=${orderCode} rspCode=${result.RspCode} msg=${result.Message}`);
      return result;
    } catch (error) {
      this.logger.error(`[VNPay IPN] intent=${orderCode} crashed`, error instanceof Error ? error.stack : String(error));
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
    if (!Number.isInteger(orderCode) || !Number.isInteger(amount) || !query.vnp_TransactionNo) {
      throw new BadRequestException('Phản hồi VNPAY không hợp lệ.');
    }
    const result = await this.processWebhook({
      orderCode,
      amount,
      reference: query.vnp_TransactionNo,
      code: query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00'
        ? '00'
        : (query.vnp_ResponseCode ?? '99'),
      accountNumber: '',
    }, 'vnpay_sandbox');
    return { confirmed: result.RspCode === '00' || result.RspCode === '02' };
  }

  async handleVnpayReturn(query: Record<string, string | undefined>) {
    if (!this.vnpayProvider.verify(query)) {
      throw new BadRequestException('Chữ ký VNPAY không hợp lệ.');
    }
    const orderCode = Number(query.vnp_TxnRef);
    const amount = Number(query.vnp_Amount) / 100;
    if (!Number.isInteger(orderCode) || !Number.isInteger(amount) || !query.vnp_TransactionNo) {
      throw new BadRequestException('Dữ liệu phản hồi từ VNPAY không hợp lệ.');
    }

    const isSuccess = query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00';
    if (isSuccess) {
      await this.processWebhook({
        orderCode,
        amount,
        reference: query.vnp_TransactionNo,
        code: '00',
        accountNumber: '',
      }, 'vnpay_sandbox');
    } else {
      const reason = query.vnp_ResponseCode === '24'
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
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
    return this.toResponse(payment);
  }

  async requireRefundForOrder(orderId: number, reason: string) {
    await this.prisma.paymentIntent.updateMany({
      where: { orders: { some: { id: orderId } }, status: 'PAID' },
      data: { status: 'REFUND_REQUIRED', failureReason: reason },
    });
  }

  private async reserve(tx: Prisma.TransactionClient, dto: CreateVnpayPaymentDto, userId: number) {
    const existing = await tx.paymentIntent.findFirst({ where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } } });
    if (existing) throw new BadRequestException('Bạn đang có một giao dịch thanh toán VNPAY chưa hoàn tất.');
    // Migration from the previous payment baseline could leave a lock behind
    // after expiry. Remove only terminal-intent locks before reserving again.
    await tx.paymentCartLock.deleteMany({
      where: {
        cartItemId: { in: dto.cartItemIds },
        paymentIntent: { status: { in: ['PAID', 'EXPIRED', 'FAILED', 'REFUND_REQUIRED', 'REFUNDED'] } },
      },
    });
    const items = await tx.cartItem.findMany({
      where: { id: { in: dto.cartItemIds }, userId },
      include: { sku: { include: { product: { include: { translations: { where: { deletedAt: null } } } } } } },
    });
    if (items.length !== dto.cartItemIds.length) throw new BadRequestException(this.messages.t('cartItemNotFound'));
    const shopIds = [...new Set(items.map((item) => item.sku.product.createdById).filter((id): id is number => id != null))];
    const activePromotions = await this.promotions.findActiveByShop(tx, shopIds);
    const discounts = new Map<number, number>();
    for (const promotion of activePromotions) for (const linked of promotion.products) {
      discounts.set(linked.productId, Math.max(discounts.get(linked.productId) ?? 0, promotion.discountPercent));
    }
    let voucher: Awaited<ReturnType<PromotionRepository['findByCode']>> = null;
    const voucherCode = dto.voucherCode?.toUpperCase();
    if (voucherCode) {
      voucher = await this.promotions.findByCode(tx, voucherCode);
      const now = new Date();
      if (!voucher || !voucher.isActive || (voucher.startAt && voucher.startAt > now) || (voucher.endAt && voucher.endAt < now) || (voucher.maxUses != null && voucher.usedCount >= voucher.maxUses) || !voucher.createdById || !shopIds.includes(voucher.createdById)) {
        throw new BadRequestException(this.messages.t('promotionNotApplicable'));
      }
    }
    const snapshots = items.map((item) => {
      if (item.quantity > item.sku.stock) throw new BadRequestException(this.messages.t('insufficientStock'));
      const discount = discounts.get(item.sku.productId) ?? 0;
      let price = Math.round(item.sku.price * (1 - discount / 100) * 100) / 100;
      if (voucher?.createdById === item.sku.product.createdById) price = Math.round(price * (1 - voucher.discountPercent / 100) * 100) / 100;
      return { productName: item.sku.product.translations[0]?.name ?? '', price, discountAmount: Math.round((item.sku.price - price) * item.quantity * 100) / 100, images: item.sku.images as Prisma.InputJsonValue, skuValue: item.sku.value, quantity: item.quantity, skuId: item.skuId };
    });
    for (const item of items) {
      const changed = await tx.sKU.updateMany({ where: { id: item.skuId, stock: { gte: item.quantity } }, data: { stock: { decrement: item.quantity } } });
      if (changed.count !== 1) throw new BadRequestException(this.messages.t('insufficientStock'));
    }
    if (voucher) await tx.promotion.update({ where: { id: voucher.id }, data: { usedCount: { increment: 1 } } });
    return tx.paymentIntent.create({
      data: {
        userId, amount: Math.round(snapshots.reduce((sum, item) => sum + item.price * item.quantity, 0)),
        voucherCode: voucherCode ?? null, voucherPromotionId: voucher?.id ?? null,
        shippingName: dto.shippingName, shippingPhone: dto.shippingPhone, shippingAddress: dto.shippingAddress,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        items: { create: snapshots }, cartLocks: { create: items.map((item) => ({ cartItemId: item.id })) },
      }, include: PAYMENT_INCLUDE,
    });
  }

  private createProviderPayment(intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>, ipAddress: string) {
    return this.vnpayProvider.createPayment({ orderCode: intent.id, amount: intent.amount, description: `Thanh toan don hang DH${intent.id}`, ipAddress });
  }

  private async attachProviderPayment(intent: Prisma.PaymentIntentGetPayload<{ include: typeof PAYMENT_INCLUDE }>, ipAddress: string) {
    const provider = await this.createProviderPayment(intent, ipAddress);
    return this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { providerPaymentId: provider.providerPaymentId, checkoutUrl: provider.checkoutUrl, provider: 'vnpay_sandbox' },
      include: PAYMENT_INCLUDE,
    });
  }

  private async processWebhook(row: WebhookRow, provider = 'vnpay_sandbox'): Promise<{ RspCode: string; Message: string }> {
    const id = Number(row.orderCode);
    if (!Number.isInteger(id) || !row.reference) return { RspCode: '01', Message: 'Invalid request' };
    const reference = row.reference;
    return this.prisma.$transaction(async (tx) => {
      const intent = await tx.paymentIntent.findUnique({ where: { id }, include: { items: true, orders: true } });
      const eventExists = await tx.paymentEvent.findUnique({ where: { provider_reference: { provider, reference } } });
      if (eventExists) return { RspCode: '02', Message: 'Order already confirmed' };
      const accepted = Boolean(intent && !intent.bankReference && row.code === '00' && Number(row.amount) === intent.amount);
      await tx.paymentEvent.create({ data: { paymentIntentId: intent?.id, provider, reference, eventType: 'PAYMENT_CALLBACK', accepted, payload: { orderCode: row.orderCode, amount: row.amount, code: row.code, accountNumber: row.accountNumber } } });
      if (!intent) return { RspCode: '01', Message: 'Order not found' };
      if (Number(row.amount) !== intent.amount) return { RspCode: '04', Message: 'Invalid amount' };
      if (!accepted) {
        // Persist the bank's reason so the FE can show it instead of polling forever.
        if (intent.status === 'PENDING') {
          await tx.paymentIntent.update({
            where: { id },
            data: {
              status: 'FAILED',
              bankReference: reference,
              receivedAmount: Number(row.amount),
              failureReason: this.describeVnpayFailure(row.code, row.reference ?? ''),
            },
          });
        }
        return { RspCode: '00', Message: 'Confirm Success' };
      }
      if (intent.status === 'EXPIRED') {
        await tx.paymentIntent.update({ where: { id }, data: { status: 'REFUND_REQUIRED', bankReference: reference, receivedAmount: Number(row.amount), failureReason: 'Thanh toán nhận sau khi QR hết hạn.' } });
        return { RspCode: '00', Message: 'Confirm Success' };
      }
      if (intent.status !== 'PENDING') return { RspCode: '02', Message: 'Order already confirmed' };

      // Tách sub-orders theo từng shop/seller
      const skuIds = intent.items.map((item) => item.skuId);
      const skus = await tx.sKU.findMany({
        where: { id: { in: skuIds } },
        select: { id: true, product: { select: { createdById: true } } },
      });
      const shopBySkuId = new Map(skus.map((s) => [s.id, s.product.createdById ?? null]));

      const itemsByShop = new Map<number | null, typeof intent.items>();
      for (const item of intent.items) {
        const shopId = shopBySkuId.get(item.skuId) ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<{ id: number; sellerId: number | null }> = [];
      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const order = await tx.order.create({
          data: {
            userId: intent.userId,
            createdById: shopId,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: 'VNPAY',
            voucherCode: intent.voucherCode,
            shippingName: intent.shippingName,
            shippingPhone: intent.shippingPhone,
            shippingAddress: intent.shippingAddress,
            paymentIntentId: intent.id,
            snapshots: {
              create: shopItems.map((item) => ({
                productName: item.productName,
                price: item.price,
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
                note: 'VNPAY IPN xác nhận thanh toán thành công.',
              },
            },
          },
        });
        createdOrders.push({ id: order.id, sellerId: shopId });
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
        data: { status: 'PAID', bankReference: reference, receivedAmount: Number(row.amount) },
      });
      void this.afterPayment(createdOrders, intent.userId, intent.items);
      return { RspCode: '00', Message: 'Confirm Success' };
    });
  }

  private async afterPayment(
    orders: Array<{ id: number; sellerId: number | null }>,
    userId: number,
    items: Array<{ productName: string; price: number; quantity: number; skuId: number; skuValue: string }>,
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
        total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      });
    }
    for (const order of orders) {
      if (order.sellerId != null) {
        void this.notification.notifyShop(order.sellerId, {
          type: 'ORDER',
          title: 'Đơn hàng mới đã thanh toán',
          message: `Đơn hàng #${order.id} đã thanh toán qua VNPAY.`,
          referenceId: order.id,
          referenceType: 'ORDER',
        });
      }
    }
  }

  private async expirePending() {
    const expired = await this.prisma.paymentIntent.findMany({ where: { status: 'PENDING', expiresAt: { lte: new Date() } }, select: { id: true } });
    for (const item of expired) await this.releaseIntent(item.id, 'QR đã hết hạn thanh toán.');
  }

  private describeVnpayFailure(code: string | undefined, reference: string): string {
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
    const reason = code && map[code] ? map[code] : `VNPay từ chối giao dịch (mã ${code ?? 'không rõ'}).`;
    return `${reason} Mã tham chiếu: ${reference}.`;
  }

  private async releaseIntent(id: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const intent = await tx.paymentIntent.findUnique({ where: { id }, include: { items: true } });
      if (!intent || intent.status !== 'PENDING') return;
      // Claim expiry first. The conditional update makes concurrent workers
      // harmless: exactly one transaction can return stock and voucher usage.
      const claimed = await tx.paymentIntent.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'EXPIRED', failureReason: reason },
      });
      if (claimed.count !== 1) return;
      for (const item of intent.items) await tx.sKU.update({ where: { id: item.skuId }, data: { stock: { increment: item.quantity } } });
      if (intent.voucherPromotionId) await tx.promotion.update({ where: { id: intent.voucherPromotionId }, data: { usedCount: { decrement: 1 } } });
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
