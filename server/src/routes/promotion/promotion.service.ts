import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ROLES } from '../../shared/constants/role.constants.js';
import { MessageService } from '../../shared/messages/index.js';
import { ProductRepository } from '../../shared/repositories/product.repository.js';
import { PromotionRepository } from '../../shared/repositories/promotion.repository.js';
import { CreatePromotionDto, UpdatePromotionDto } from './dto/promotion.dto.js';

@Injectable()
export class PromotionService {
  constructor(
    private readonly promotionRepository: PromotionRepository,
    private readonly productRepository: ProductRepository,
    private readonly messageService: MessageService,
  ) {}

  async findAll(userId: number, roleName: string) {
    if (roleName === ROLES.ADMIN) {
      return this.promotionRepository.findAll();
    }
    return this.promotionRepository.findByOwner(userId);
  }

  private async assertOwnership(id: number, userId: number, roleName: string) {
    const promotion = await this.promotionRepository.findById(id);
    if (!promotion) {
      throw new NotFoundException(this.messageService.t('promotionNotFound'));
    }
    if (roleName !== ROLES.ADMIN && promotion.createdById !== userId) {
      throw new BadRequestException(this.messageService.t('permissionDenied'));
    }
    return promotion;
  }

  async findOne(id: number, userId: number, roleName: string) {
    return this.assertOwnership(id, userId, roleName);
  }

  async create(dto: CreatePromotionDto, userId: number) {
    const productIds = dto.productIds ?? [];
    for (const productId of productIds) {
      const product = await this.productRepository.findOneByOwner(productId, userId);
      if (!product) {
        throw new BadRequestException(this.messageService.t('productNotFound'));
      }
    }

    return this.promotionRepository.create(
      {
        name: dto.name,
        type: dto.type,
        discountPercent: dto.discountPercent,
        code: dto.code ? dto.code.toUpperCase() : null,
        startAt: dto.startAt ?? null,
        endAt: dto.endAt ?? null,
        maxUses: dto.maxUses ?? null,
        createdById: userId,
      },
      productIds,
    );
  }

  async update(
    id: number,
    dto: UpdatePromotionDto,
    userId: number,
    roleName: string,
  ) {
    await this.assertOwnership(id, userId, roleName);
    const productIds = dto.productIds ?? [];
    for (const productId of productIds) {
      const product = await this.productRepository.findOneByOwner(productId, userId);
      if (!product) {
        throw new BadRequestException(this.messageService.t('productNotFound'));
      }
    }

    return this.promotionRepository.update(id, {
      name: dto.name,
      discountPercent: dto.discountPercent,
      code: dto.code ? dto.code.toUpperCase() : undefined,
      startAt: dto.startAt ?? null,
      endAt: dto.endAt ?? null,
      maxUses: dto.maxUses,
      isActive: dto.isActive,
      products: productIds.length
        ? {
            deleteMany: {},
            create: productIds.map((productId) => ({ productId })),
          }
        : undefined,
    });
  }

  async remove(id: number, userId: number, roleName: string) {
    await this.assertOwnership(id, userId, roleName);
    return this.promotionRepository.softDelete(id);
  }
}
