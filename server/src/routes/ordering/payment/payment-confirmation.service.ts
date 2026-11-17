import { Injectable } from '@nestjs/common';
import { ActorType, Prisma } from '../../../../generated/prisma/client.js';
import { MailService } from '../../../shared/services/mail.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { DomainEventsService } from '../../../shared/events/domain-events.service.js';
import { PricingService } from '../../../shared/pricing/pricing.service.js';
import type { PricedShop } from '../../../shared/pricing/pricing.core.js';
import { type AttributionByShop } from '../../../shared/pricing/attribution.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { lineAmount } from '../../../shared/utils/money.js';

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
        where: { lockedPaymentIntentId: intent.id },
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
}
