import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ROLES } from '../../shared/constants/role.constants.js';
import { MessageService } from '../../shared/messages/index.js';
import { BrandRepository } from '../../shared/repositories/brand.repository.js';
import { CategoryRepository } from '../../shared/repositories/category.repository.js';
import { LanguageRepository } from '../../shared/repositories/language.repository.js';
import { ProductRepository } from '../../shared/repositories/product.repository.js';
import { AnalyticsService } from '../analytics/analytics.service.js';
import {
  CreateProductDto,
  UpdateProductDto,
import { NotificationService } from '../notification/notification.service.js';
import {
  CreateProductDto,
  UpdateProductDto,
  UpsertProductTranslationDto,
} from './dto/product.dto.js';
import { ProductListQueryDto } from './dto/product-query.dto.js';

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    private readonly productRepository: ProductRepository,
    private readonly brandRepository: BrandRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly languageRepository: LanguageRepository,
    private readonly messageService: MessageService,
    private readonly analyticsService: AnalyticsService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAllPublic(query: ProductListQueryDto) {
    return this.productRepository.findAllPublic({
      brandId: query.brandId,
      sellerId: query.sellerId,
      categoryIds: query.categoryId
        ? await this.collectCategorySubtree(query.categoryId)
        : undefined,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      keyword: query.keyword,
      sortBy: query.sortBy,
      order: query.order,
      page: query.page,
      limit: query.limit,
      isFlashSale: query.isFlashSale,
    });
  }

  private async collectCategorySubtree(rootId: number): Promise<number[]> {
    const categories = await this.categoryRepository.findAll();
    const ids = new Set<number>([rootId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of categories) {
        if (c.parentCategoryId && ids.has(c.parentCategoryId) && !ids.has(c.id)) {
          ids.add(c.id);
          changed = true;
        }
      }
    }
    return [...ids];
  }

  async findPublicById(id: number) {
    const product = await this.productRepository.findById(id);
    if (!product || !product.isPublic || product.moderationStatus !== 'APPROVED') {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    // Đếm lượt xem — lỗi không được làm hỏng trang chi tiết
    try {
      await this.analyticsService.trackView(id);
    } catch (err) {
      this.logger.warn(`trackView fail product ${id}: ${(err as Error).message}`);
    }
    return product;
  }

  async findAllManage(userId: number, roleName: string) {
    if (roleName === ROLES.ADMIN) {
      return this.productRepository.findAll();
    }
    return this.productRepository.findAllByOwner(userId);
  }

  async findOneManage(id: number, userId: number, roleName: string) {
    const product =
      roleName === ROLES.ADMIN
        ? await this.productRepository.findById(id)
        : await this.productRepository.findOneByOwner(id, userId);
    if (!product) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    return product;
  }

  async create(dto: CreateProductDto, userId: number) {
    const brand = await this.brandRepository.findById(dto.brandId);
    if (!brand) {
      throw new NotFoundException(this.messageService.t('brandNotFound'));
    }

    for (const categoryId of dto.categoryIds) {
      const category = await this.categoryRepository.findById(categoryId);
      if (!category) {
        throw new NotFoundException(this.messageService.t('categoryNotFound'));
      }
    }

    for (const translation of dto.translations) {
      const language = await this.languageRepository.findById(
        translation.languageId,
      );
      if (!language) {
        throw new NotFoundException(this.messageService.t('languageNotFound'));
      }
    }

    return this.productRepository.create({
      basePrice: dto.basePrice,
      virtualPrice: dto.virtualPrice,
      brandId: dto.brandId,
      isPublic: dto.isPublic,
      ownerId: userId,
      brandName: brand.translations[0]?.name ?? '',
      categoryName: dto.categoryIds[0]
        ? ((await this.categoryRepository.findById(dto.categoryIds[0]))
            ?.translations[0]?.name ?? '')
        : '',
      translations: dto.translations,
      categoryIds: dto.categoryIds,
      variants: dto.variants,
      skus: dto.skus,
    });
  }

  async update(id: number, dto: UpdateProductDto, userId: number, roleName: string) {
    await this.findOneManage(id, userId, roleName);

    if (dto.brandId !== undefined) {
      const brand = await this.brandRepository.findById(dto.brandId);
      if (!brand) {
        throw new NotFoundException(this.messageService.t('brandNotFound'));
      }
    }

    if (dto.categoryIds !== undefined) {
      for (const categoryId of dto.categoryIds) {
        const category = await this.categoryRepository.findById(categoryId);
        if (!category) {
          throw new NotFoundException(this.messageService.t('categoryNotFound'));
        }
      }
    }

    if (dto.translations !== undefined) {
      for (const translation of dto.translations) {
        const language = await this.languageRepository.findById(
          translation.languageId,
        );
        if (!language) {
          throw new NotFoundException(this.messageService.t('languageNotFound'));
        }
      }
    }

    return this.productRepository.update(id, {
      basePrice: dto.basePrice,
      virtualPrice: dto.virtualPrice,
      brandId: dto.brandId,
      isPublic: dto.isPublic,
      updatedById: userId,
      brandName: dto.brandId
        ? ((await this.brandRepository.findById(dto.brandId))
            ?.translations[0]?.name ?? '')
        : undefined,
      categoryName:
        dto.categoryIds && dto.categoryIds.length > 0
          ? ((await this.categoryRepository.findById(dto.categoryIds[0]))
              ?.translations[0]?.name ?? '')
          : undefined,
      translations: dto.translations,
      categoryIds: dto.categoryIds,
      variants: dto.variants,
      skus: dto.skus,
    });
  }

  async remove(id: number, userId: number, roleName: string) {
    await this.findOneManage(id, userId, roleName);
    await this.productRepository.softDelete(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async getTranslations(id: number, userId: number, roleName: string) {
    await this.findOneManage(id, userId, roleName);
    return this.productRepository.findTranslations(id);
  }

  async upsertTranslation(
    id: number,
    languageId: number,
    dto: UpsertProductTranslationDto,
    userId: number,
    roleName: string,
  ) {
    await this.findOneManage(id, userId, roleName);

    const language = await this.languageRepository.findById(languageId);
    if (!language) {
      throw new NotFoundException(this.messageService.t('languageNotFound'));
    }

    return this.productRepository.upsertTranslation(
      id,
      languageId,
      { name: dto.name, description: dto.description },
      userId,
    );
  }

  /** Admin duyệt/từ chối listing sản phẩm. */
  async moderate(id: number, status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    // dùng update của productRepository — updatedById là optional khi admin action
    const updated = await this.productRepository.update(id, {
      moderationStatus: status,
      updatedById: product.updatedById ?? product.createdById ?? 0,
    });

    if (updated.createdById && status !== 'PENDING') {
      void this.notificationService.notifyShop(updated.createdById, {
        type: 'PRODUCT',
        title: 'Kiểm duyệt sản phẩm',
        message: `Sản phẩm "${product.translations[0]?.name ?? product.sku}" đã bị ${status === 'APPROVED' ? 'chấp nhận' : 'từ chối'}`,
        referenceId: product.id,
        referenceType: 'PRODUCT',
      });
    }

    return updated;
  }
}
