import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { CartRepository } from '../../../shared/repositories/cart.repository.js';
import { PromotionRepository } from '../../../shared/repositories/promotion.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { PricingService } from '../../../shared/pricing/pricing.service.js';
import { ShippingService } from '../../../shared/shipping/shipping.service.js';
import {
  AddCartItemDto,
  CartQuoteDto,
  UpdateCartItemDto,
} from './dto/cart.dto.js';

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepository: CartRepository,
    private readonly messageService: MessageService,
    private readonly promotionRepository: PromotionRepository,
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly shipping: ShippingService,
  ) {}

  /** GĐ2: báo giá giỏ hàng (cùng cách tính với COD và VNPAY), kèm voucher của các shop trong giỏ. */
  async quote(userId: number, dto: CartQuoteDto) {
    const items = await this.prisma.cartItem.findMany({
      where: {
        userId,
        ...(dto.cartItemIds ? { id: { in: dto.cartItemIds } } : {}),
      },
      select: {
        id: true,
        skuId: true,
        quantity: true,
        sku: {
          select: {
            price: true,
            productId: true,
            product: { select: { createdById: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    const lines = items.map((item) => ({
      key: item.id,
      skuId: item.skuId,
      productId: item.sku.productId,
      shopId: item.sku.product.createdById ?? 0,
      basePrice: item.sku.price,
      quantity: item.quantity,
    }));
    const ship = await this.shipping.quoteForLines(
      this.prisma,
      lines,
      dto.shippingProvinceCode,
    );
    const quote = await this.pricing.quote(
      this.prisma,
      userId,
      lines,
      dto.voucherCodes ?? [],
      new Date(),
      ship.feeByShop,
    );
    const offers = await this.pricing.offers(this.prisma, userId, [
      ...new Set(lines.map((l) => l.shopId)),
    ]);
    return {
      ...quote,
      offers,
      shipping: { missingProvince: ship.missingProvince, shops: ship.shops },
    };
  }

  async getCart(userId: number) {
    const items = await this.cartRepository.findByUserId(userId);

    // Khuyến mãi giảm giá đang hiệu lực của các shop trong giỏ
    const shopIds = [
      ...new Set(
        items
          .map((i) => i.sku.product.createdById)
          .filter((id): id is number => id != null),
      ),
    ];
    const promotions = await this.promotionRepository.findActiveByShop(
      this.prisma,
      shopIds,
    );
    const productDiscount = new Map<number, number>();
    for (const promo of promotions) {
      for (const link of promo.products) {
        const current = productDiscount.get(link.productId) ?? 0;
        if (promo.discountPercent > current) {
          productDiscount.set(link.productId, promo.discountPercent);
        }
      }
    }

    const groups = new Map<
      number,
      { shopId: number; shopName: string; items: unknown[] }
    >();
    for (const item of items) {
      const product = item.sku.product;
      const shopId = product.createdById ?? 0;
      const shopName =
        product.createdBy?.shopName ?? product.createdBy?.name ?? '';
      const promotionPercent = productDiscount.get(product.id) ?? null;

      if (!groups.has(shopId)) {
        groups.set(shopId, { shopId, shopName, items: [] });
      }
      groups.get(shopId)!.items.push({ ...item, promotionPercent });
    }

    return [...groups.values()];
  }

  async addItem(userId: number, dto: AddCartItemDto) {
    const sku = await this.cartRepository.findSkuById(dto.skuId);
    if (!sku) {
      throw new NotFoundException(this.messageService.t('skuNotFound'));
    }
    if (await this.cartRepository.isOwnShopSku(userId, dto.skuId)) {
      throw new BadRequestException(
        'Bạn không thể mua sản phẩm của chính gian hàng mình.',
      );
    }

    const existing = await this.cartRepository.findBySku(userId, dto.skuId);
    if (existing) {
      await this.assertNotPaymentLocked(existing.id, userId);
    }
    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;
    if (newQuantity > sku.stock) {
      throw new BadRequestException(this.messageService.t('insufficientStock'));
    }

    const item = await this.cartRepository.upsertItem(
      userId,
      dto.skuId,
      dto.quantity,
      dto.refPostId,
      dto.refCuratorId,
    );
    // GĐ7.8: đếm lượt thêm vào giỏ theo ngày (phễu); lỗi đếm không chặn thêm giỏ.
    await this.cartRepository
      .countCartAdd(sku.productId)
      .catch(() => undefined);
    return item;
  }

  async updateItem(id: number, userId: number, dto: UpdateCartItemDto) {
    await this.assertNotPaymentLocked(id, userId);
    const item = await this.cartRepository.findByIdForUser(id, userId);
    if (!item) {
      throw new NotFoundException(this.messageService.t('cartItemNotFound'));
    }

    if (dto.quantity > item.sku.stock) {
      throw new BadRequestException(this.messageService.t('insufficientStock'));
    }

    return this.cartRepository.updateQuantity(id, userId, dto.quantity);
  }

  async removeItem(id: number, userId: number) {
    await this.assertNotPaymentLocked(id, userId);
    const item = await this.cartRepository.findByIdForUser(id, userId);
    if (!item) {
      throw new NotFoundException(this.messageService.t('cartItemNotFound'));
    }

    await this.cartRepository.remove(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }

  private async assertNotPaymentLocked(id: number, userId: number) {
    const lock = await this.prisma.paymentCartLock.findFirst({
      where: { cartItemId: id, paymentIntent: { userId, status: 'PENDING' } },
    });
    if (lock) {
      throw new BadRequestException(
        'Sản phẩm đang được giữ cho một giao dịch thanh toán VNPAY.',
      );
    }
  }
}
