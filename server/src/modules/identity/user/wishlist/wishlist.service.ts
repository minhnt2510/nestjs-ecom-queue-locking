import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../../core/messages/messages.js';
import { WishlistRepository } from '../../../../domain/repositories/wishlist.repository.js';
import { ProductReadRepository } from '../../../../domain/repositories/product-read.repository.js';

@Injectable()
export class WishlistService {
  constructor(
    private readonly wishlistRepository: WishlistRepository,
    private readonly reads: ProductReadRepository,
    private readonly messageService: MessageService,
  ) {}

  findAll(userId: number) {
    return this.wishlistRepository.findAllByUser(userId);
  }

  async add(userId: number, productId: number) {
    const product = await this.reads.findById(productId);
    if (!product || !product.isPublic) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    return this.wishlistRepository.add(userId, productId);
  }

  async remove(userId: number, productId: number) {
    await this.wishlistRepository.remove(userId, productId);
    return { message: this.messageService.t('wishlistRemoved') };
  }
}
