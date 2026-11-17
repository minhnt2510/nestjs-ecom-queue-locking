import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, ActorType } from '../../../generated/prisma/client.js';
import { MessageService } from '../../core/i18n/messages.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { lockCheckout } from '../../common/utils/checkout-lock.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { DomainEventsService } from '../../core/events/domain-events.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { appliedPromotionIds, refPostOf } from '../pricing/attribution.js';
import { ShippingService } from '../shipping/shipping.service.js';
import { orderInclude } from './order.types.js';

/** Tạo đơn COD từ giỏ hàng trong một transaction: khóa checkout, tính giá, trừ kho, ghi đơn theo từng shop. */
@Injectable()
export class OrderCheckoutRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly inventory: InventoryService,
    private readonly events: DomainEventsService,
    private readonly pricing: PricingService,
    private readonly shipping: ShippingService,
  ) {}

  async createOrder(
    userId: number,
    cartItemIds?: number[],
    shipping?: {
      shippingName?: string;
      shippingPhone?: string;
      shippingAddress?: string;
      /** GĐ3: mã tỉnh/thành nhận (AdminArea), bắt buộc để tính phí ship. */
      shippingProvinceCode?: string;
    },
    voucherCodes: string[] = [],
    requestKey?: string,
    expectedTotal?: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Chờ lần checkout trước (COD hoặc VNPAY) của cùng người mua commit xong.
      await lockCheckout(tx, userId);
      // GĐ1.13: gửi lại cùng requestKey (nhấn lặp, mạng chập chờn) trả về đúng các đơn đã tạo.
      if (requestKey) {
        const orders = await tx.order.findMany({
          where: { userId, checkoutKey: requestKey },
          include: orderInclude,
          omit: { checkoutKey: true },
          orderBy: { id: 'asc' },
        });
        if (orders.length) return { orders, replayed: true };
      }
      const items = await tx.cartItem.findMany({
        where: {
          userId,
          ...(cartItemIds ? { id: { in: cartItemIds } } : {}),
        },
        include: {
          sku: {
            include: {
              product: {
                include: {
                  translations: {
                    where: { deletedAt: null },
                    include: { language: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      if (items.length === 0) {
        throw new BadRequestException(this.messageService.t('cartEmpty'));
      }
      if (cartItemIds && items.length !== cartItemIds.length) {
        throw new BadRequestException(
          this.messageService.t('cartItemNotFound'),
        );
      }
      // Không đặt COD bằng cart item đang được giữ cho giao dịch VNPAY chưa kết thúc.
      const reserved = await tx.cartItem.count({
        where: {
          id: { in: items.map((i) => i.id) },
          lockedPayment: { status: 'PENDING', expiresAt: { gt: new Date() } },
        },
      });
      if (reserved > 0) {
        throw new BadRequestException(
          this.messageService.t('cartItemReservedForPayment'),
        );
      }

      const totalBySku = new Map<number, { quantity: number; stock: number }>();
      for (const item of items) {
        if (item.sku.deletedAt || item.sku.product.deletedAt) {
          throw new BadRequestException(
            'Sản phẩm hoặc phiên bản đã ngừng bán. Vui lòng cập nhật giỏ hàng.',
          );
        }
        const current = totalBySku.get(item.skuId);
        const next = (current?.quantity ?? 0) + item.quantity;
        totalBySku.set(item.skuId, { quantity: next, stock: item.sku.stock });
      }
      for (const { quantity, stock } of totalBySku.values()) {
        if (quantity > stock) {
          throw new BadRequestException(
            this.messageService.t('insufficientStock'),
          );
        }
      }

      // Khuyến mãi DISCOUNT/FLASH_SALE theo sản phẩm đang hiệu lực
      const shopIds = new Set(
        items
          .map((i) => i.sku.product.createdById)
          .filter((id): id is number => id != null),
      );

      // Check vacation mode
      const shopsOnVacation = await tx.shopSetting.findMany({
        where: { sellerId: { in: [...shopIds] }, vacationMode: true },
        select: { seller: { select: { shopName: true, name: true } } },
      });
      if (shopsOnVacation.length > 0) {
        throw new BadRequestException(
          `Cửa hàng ${shopsOnVacation[0].seller.shopName || shopsOnVacation[0].seller.name} đang trong chế độ tạm nghỉ, không thể đặt hàng.`,
        );
      }
      // GĐ3: phí ship theo shop (tỉnh lấy hàng → tỉnh nhận, cân nặng SKU).
      const provinceCode = this.shipping.assertProvince(
        shipping?.shippingProvinceCode,
      );
      const shippingQuote = await this.shipping.quoteForLines(
        tx,
        items.map((item) => ({
          shopId: item.sku.product.createdById ?? 0,
          skuId: item.skuId,
          quantity: item.quantity,
        })),
        provinceCode,
      );
      // GĐ2: tính giá qua PricingService (giảm giá/flash sale → combo → voucher → freeship).
      const quote = await this.pricing.quote(
        tx,
        userId,
        items.map((item) => ({
          key: item.id,
          skuId: item.skuId,
          productId: item.sku.productId,
          shopId: item.sku.product.createdById ?? 0,
          basePrice: item.sku.price,
          quantity: item.quantity,
        })),
        voucherCodes,
        new Date(),
        shippingQuote.feeByShop,
      );
      this.pricing.assertNoVoucherErrors(quote);
      this.pricing.assertExpectedTotal(quote, expectedTotal);
      const pricedByKey = new Map(quote.lines.map((l) => [l.key, l]));

      // Nhóm sản phẩm theo từng shop để tạo sub-order độc lập
      const itemsByShop = new Map<number | null, typeof items>();
      for (const item of items) {
        const shopId = item.sku.product.createdById ?? null;
        if (!itemsByShop.has(shopId)) {
          itemsByShop.set(shopId, []);
        }
        itemsByShop.get(shopId)!.push(item);
      }

      const createdOrders: Array<Awaited<ReturnType<typeof tx.order.create>>> =
        [];

      for (const [shopId, shopItems] of itemsByShop.entries()) {
        const shopQuote = quote.shops.find((sq) => sq.shopId === (shopId ?? 0));
        const shopSnapshotRows = shopItems.map((item) => {
          const priced = pricedByKey.get(item.id)!;
          return {
            productName: item.sku.product.translations[0]?.name ?? '',
            price: Math.round(priced.finalUnitPrice),
            lineTotal: priced.lineTotal,
            discountAmount:
              priced.basePrice * priced.quantity - priced.lineTotal,
            images: item.sku.images as Prisma.InputJsonValue,
            skuValue: item.sku.value,
            quantity: item.quantity,
            skuId: item.skuId,
          };
        });
        const appliedCodes = [
          shopQuote?.voucher?.code,
          shopQuote?.freeship?.code,
        ]
          .filter(Boolean)
          .join(',');

        const order = await tx.order.create({
          data: {
            userId,
            createdById: shopId ?? undefined,
            status: 'PENDING_CONFIRMATION',
            paymentMethod: 'COD',
            voucherCode: appliedCodes || null,
            itemsSubtotal: shopQuote?.itemsSubtotal ?? 0,
            productDiscount: shopQuote?.productDiscount ?? 0,
            comboDiscount: shopQuote?.comboDiscount ?? 0,
            voucherDiscount: shopQuote?.voucherDiscount ?? 0,
            shippingFee: shopQuote?.shippingFee ?? 0,
            shippingDiscount: shopQuote?.shippingDiscount ?? 0,
            totalAmount: shopQuote?.total ?? 0,
            shippingName: shipping?.shippingName ?? null,
            shippingPhone: shipping?.shippingPhone ?? null,
            shippingAddress: shipping?.shippingAddress ?? null,
            shippingProvinceCode: provinceCode,
            // GĐ7.6/7.8: quy kết bài đăng (ref) và khuyến mãi đã áp
            refPostId: refPostOf(shopItems),
            checkoutKey: requestKey ?? null,
            promotionIds: appliedPromotionIds(quote, shopId ?? 0),
            snapshots: {
              create: shopSnapshotRows,
            },
            history: {
              create: {
                newStatus: 'PENDING_CONFIRMATION',
                actorType: ActorType.BUYER,
                actorId: userId,
                note: 'Khách hàng đặt đơn',
              },
            },
          },
        });
        createdOrders.push(order);
      }

      // Giữ suất flash sale, lượt voucher có điều kiện; ghi lượt dùng theo đơn (GĐ2.4, GĐ2.7).
      await this.pricing.reserve(tx, quote, userId, {
        orderIdByShop: new Map(
          createdOrders.map((o) => [o.createdById ?? 0, o.id]),
        ),
      });

      // Xuất kho qua sổ kho: trừ có điều kiện stock >= số lượng, ghi movement SALE theo đơn.
      const orderByShop = new Map(
        createdOrders.map((o) => [o.createdById ?? null, o.id]),
      );
      for (const item of items) {
        const orderId = orderByShop.get(item.sku.product.createdById ?? null);
        await this.inventory.apply(tx, {
          skuId: item.skuId,
          delta: -item.quantity,
          type: 'SALE',
          referenceType: 'ORDER',
          referenceId: orderId,
          actorId: userId,
          reason: 'Đặt hàng COD',
        });
      }

      await tx.cartItem.deleteMany({
        where: { id: { in: items.map((i) => i.id) } },
      });

      for (const order of createdOrders) {
        await this.events.emit(tx, {
          type: 'ORDER_CREATED',
          aggregateType: 'ORDER',
          aggregateId: order.id,
          shopId: order.createdById,
          payload: { paymentMethod: 'COD', buyerId: userId },
        });
      }
      const orders = await tx.order.findMany({
        where: { id: { in: createdOrders.map((o) => o.id) } },
        include: orderInclude,
        omit: { checkoutKey: true },
        orderBy: { id: 'asc' },
      });
      return { orders, replayed: false };
    });
  }
}
