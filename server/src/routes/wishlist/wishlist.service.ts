import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { WishlistRepository } from '../../shared/repositories/wishlist.repository.js';
import { ProductRepository } from '../../shared/repositories/product.repository.js';

@Injectable()
export class WishlistService {
  constructor(
    private readonly wishlistRepository: WishlistRepository,
    private readonly productRepository: ProductRepository,
    private readonly messageService: MessageService,
  ) {}

  findAll(userId: number) {
    return this.wishlistRepository.findAllByUser(userId);
  }

  async add(userId: number, productId: number) {
    const product = await this.productRepository.findById(productId);
    if (!product || !product.isPublic) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    await this.wishlistRepository.add(userId, productId);
    return { message: this.messageService.t('wishlistAdded') };
  }

  async remove(userId: number, productId: number) {
    await this.wishlistRepository.remove(userId, productId);
    return { message: this.messageService.t('wishlistRemoved') };
  }
}
