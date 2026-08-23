import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { CartRepository } from '../../shared/repositories/cart.repository.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepository: CartRepository,
    private readonly messageService: MessageService,
  ) {}

  async getCart(userId: number) {
    const items = await this.cartRepository.findByUserId(userId);

    const groups = new Map<number, { shopId: number; shopName: string; items: unknown[] }>();
    for (const item of items) {
      const product = item.sku.product;
      const shopId = product.createdById ?? 0;
      const shopName =
        product.createdBy?.shopName ?? product.createdBy?.name ?? '';

      if (!groups.has(shopId)) {
        groups.set(shopId, { shopId, shopName, items: [] });
      }
      groups.get(shopId)!.items.push(item);
    }

    return [...groups.values()];
  }

  async addItem(userId: number, dto: AddCartItemDto) {
    const sku = await this.cartRepository.findSkuById(dto.skuId);
    if (!sku) {
      throw new NotFoundException(this.messageService.t('skuNotFound'));
    }

    const existing = await this.cartRepository.findBySku(userId, dto.skuId);
    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;
    if (newQuantity > sku.stock) {
      throw new BadRequestException(this.messageService.t('insufficientStock'));
    }

    return this.cartRepository.upsertItem(userId, dto.skuId, dto.quantity);
  }

  async updateItem(id: number, userId: number, dto: UpdateCartItemDto) {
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
    const item = await this.cartRepository.findByIdForUser(id, userId);
    if (!item) {
      throw new NotFoundException(this.messageService.t('cartItemNotFound'));
    }

    await this.cartRepository.remove(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }
}
