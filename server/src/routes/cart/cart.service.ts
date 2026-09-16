import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { CartRepository } from '../../shared/repositories/cart.repository.js';
import { PromotionRepository } from '../../shared/repositories/promotion.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepository: CartRepository,
    private readonly messageService: MessageService,
    private readonly promotionRepository: PromotionRepository,
    private readonly prisma: PrismaService,
  ) {}

  async getCart(userId: number) {
    const items = await this.cartRepository.findByUserId(userId);

    // Khuyến mãi giảm giá đang hiệu lực của các shop trong giỏ
    const shopIds = [
      ...new Set(items.map((i) => i.sku.product.createdById).filter((id): id is number => id != null)),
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

    const groups = new Map<number, { shopId: number; shopName: string; items: unknown[] }>();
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

    const existing = await this.cartRepository.findBySku(userId, dto.skuId);
    if (existing) {
      await this.assertNotPaymentLocked(existing.id, userId);
    }
    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;
    if (newQuantity > sku.stock) {
      throw new BadRequestException(this.messageService.t('insufficientStock'));
    }

    return this.cartRepository.upsertItem(userId, dto.skuId, dto.quantity);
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
      throw new BadRequestException('Sản phẩm đang được giữ cho một giao dịch thanh toán VNPAY.');
    }
  }
}
