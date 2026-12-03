import { Injectable } from '@nestjs/common';
import { ActorType } from '../../../../generated/prisma/client.js';
import { MailService } from '../../../core/mail/mail.service.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { DomainEventsService } from '../../../core/events/domain-events.service.js';
import { PricingService } from '../../../domain/pricing/pricing.service.js';
import type { PricedShop } from '../../../domain/pricing/pricing.core.js';
import { checkoutOf } from '../../../domain/payments/checkout-snapshot.js';
import { orderMoney } from '../../../domain/pricing/order-money.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { lineAmount } from '../../../common/utils/money.js';

type WebhookRow = {
  orderCode?: number | string;
  amount?: number | string;
  reference?: string;
  code?: string;
  desc?: string;
  accountNumber?: number | string;
};

/** Xác nhận tiền về (VNPAY IPN, SePay): chống trùng, đối chiếu số tiền, tạo đơn, thông báo. */
@Injectable()
export class PaymentConfirmationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notification: NotificationService,
    private readonly mail: MailService,
    private readonly events: DomainEventsService,
    private readonly pricing: PricingService,
  ) {}

  async processWebhook(
    row: WebhookRow,
    provider = 'vnpay_sandbox',
  ): Promise<{ RspCode: string; Message: string }> {
    const id = Number(row.orderCode);
    if (!Number.isInteger(id) || !row.reference)
      return { RspCode: '01', Message: 'Invalid request' };
    const reference = row.reference;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${id} FOR UPDATE`;
      const intent = await tx.paymentIntent.findUnique({
        where: { id },
        include: { orders: true },
      });
      if (!intent) return { RspCode: '01', Message: 'Order not found' };
      // Chống IPN/webhook trùng: giao dịch đã xử lý (đã nhận tiền / đã thất bại) thì bỏ qua.
      if (intent.status !== 'PENDING' && intent.status !== 'EXPIRED')
        return { RspCode: '02', Message: 'Order already confirmed' };
      if (Number(row.amount) !== intent.amount)
        return { RspCode: '04', Message: 'Invalid amount' };
      // VietQR: lưu mã giao dịch ngân hàng (unique) để một lần chuyển tiền không gán cho hai giao dịch.
      const ref = intent.method === 'VIETQR' ? reference : undefined;
      if (ref) {
        const used = await tx.paymentIntent.count({
          where: { providerRef: ref, id: { not: id } },
        });
        if (used) return { RspCode: '02', Message: 'Order already confirmed' };
      }
      if (row.code !== '00') {
        // Thanh toán không thành công: giữ nguyên PENDING để hàng vẫn được giữ tới khi hết hạn,
        // rồi job payment:expire-pending trả kho, voucher, suất flash sale (UC13 – 5.2, UC33).
        // Không chuyển FAILED ở đây: trước đây FAILED làm hàng bị giữ vĩnh viễn vì job chỉ quét PENDING.
        return { RspCode: '00', Message: 'Confirm Success' };
      }
      if (intent.status === 'EXPIRED') {
        // Tiền đến sau khi giữ hàng hết hạn: chờ admin hoàn cả giao dịch.
        await tx.paymentIntent.update({
          where: { id },
          data: { status: 'REFUND_REQUIRED', providerRef: ref },
        });
        return { RspCode: '00', Message: 'Confirm Success' };
      }

      const method = provider === 'sepay' ? 'VIETQR' : 'VNPAY';
      const methodLabel =
        method === 'VIETQR' ? 'chuyển khoản VietQR (SePay)' : 'VNPAY IPN';
      // Tách sub-orders theo từng shop/seller
      const checkout = checkoutOf(intent.checkout);
      const lines = checkout.items;
      const skuIds = lines.map((item) => item.skuId);
      const skus = await tx.sKU.findMany({
        where: { id: { in: skuIds } },
        select: { id: true, product: { select: { sellerId: true } } },
      });
      const shopBySkuId = new Map(
        skus.map((s) => [s.id, s.product.sellerId ?? null]),
      );

      const itemsByShop = new Map<number | null, typeof lines>();
      for (const item of lines) {
        const shopId = shopBySkuId.get(item.skuId) ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<{ id: number; sellerId: number | null }> = [];
      const quote = (checkout.quote ?? {}) as {
        shops?: PricedShop[];
        shippingProvinceCode?: string;
      };
      const pricedShops = quote.shops ?? [];
      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const sq = pricedShops.find((p) => p.shopId === (shopId ?? 0));
        const net = shopItems.reduce((sum, item) => sum + lineAmount(item), 0);
        const order = await tx.order.create({
          data: {
            userId: intent.userId,
            sellerId: shopId!,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: method,
            // Giao dịch thiếu báo giá theo shop: tính lại tổng từ dòng hàng.
            ...(sq
              ? orderMoney(sq)
              : {
                  subtotal: shopItems.reduce(
                    (sum, item) => sum + lineAmount(item) + item.discountAmount,
                    0,
                  ),
                  discount: shopItems.reduce(
                    (sum, item) => sum + item.discountAmount,
                    0,
                  ),
                  shippingFee: 0,
                  total: net,
                }),
            shippingName: checkout.shipping.name ?? '',
            shippingPhone: checkout.shipping.phone ?? '',
            shippingAddress: checkout.shipping.address ?? '',
            shippingProvinceCode:
              checkout.shipping.provinceCode ??
              quote.shippingProvinceCode ??
              null,
            paymentIntentId: intent.id,
            items: {
              create: shopItems.map((item) => ({
                productName: item.productName,
                price: item.price,
                lineTotal: lineAmount(item),
                image: item.image,
                skuValue: item.skuValue,
                quantity: item.quantity,
                skuId: item.skuId,
              })),
            },
            history: {
              create: {
                status: 'PENDING_CONFIRMATION',
                actor: ActorType.SYSTEM,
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
        where: { lockedPaymentIntentId: intent.id },
      });
      await tx.paymentIntent.update({
        where: { id },
        data: { status: 'PAID', providerRef: ref },
      });
      // GĐ2: lượt voucher/suất flash sale đang giữ chuyển thành đã dùng, gắn vào đơn theo shop.
      await this.pricing.confirmIntent(
        tx,
        intent.id,
        new Map(createdOrders.map((o) => [o.sellerId ?? 0, o.id])),
      );
      void this.afterPayment(createdOrders, intent.userId, lines, method);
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
}
