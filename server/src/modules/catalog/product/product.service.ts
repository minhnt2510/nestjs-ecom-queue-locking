import { Injectable, NotFoundException } from '@nestjs/common';
import {
  contentChanges,
  parseAttributeFilter,
} from '../../../domain/catalog/content-changes.js';
import { ROLES } from '../../../common/constants/role.constants.js';
import { MessageService } from '../../../core/messages/messages.js';
import { BrandRepository } from '../../../domain/repositories/brand.repository.js';
import { CategoryRepository } from '../../../domain/repositories/category.repository.js';
import { ProductRepository } from '../../../domain/repositories/product.repository.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import { ProductListQueryDto } from './dto/product-query.dto.js';
import { ProductReadRepository } from '../../../domain/repositories/product-read.repository.js';

@Injectable()
export class ProductService {
  constructor(
    private readonly productRepository: ProductRepository,
    private readonly reads: ProductReadRepository,
    private readonly brandRepository: BrandRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly messageService: MessageService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAllPublic(query: ProductListQueryDto) {
    return this.reads.findAllPublic({
      brandId: query.brandId,
      sellerId: query.sellerId,
      categoryIds: query.categoryId
        ? await this.collectCategorySubtree(query.categoryId)
        : undefined,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      keyword: query.keyword,
      anyKeywords: query.anyKeyword
        ?.split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      minRating: query.minRating,
      ids: query.ids
        ?.split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 48),
      sortBy: query.sortBy,
      order: query.order,
      page: query.page,
      limit: query.limit,
      isFlashSale: query.isFlashSale,
      attributes: parseAttributeFilter(query.attrs),
    });
  }

  private async collectCategorySubtree(rootId: number): Promise<number[]> {
    const categories = await this.categoryRepository.findAll();
    const ids = new Set<number>([rootId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of categories) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          changed = true;
        }
      }
    }
    return [...ids];
  }

  async findPublicById(id: number) {
    const product = await this.reads.findById(id);
    if (
      !product ||
      !product.isPublic ||
      product.moderationStatus !== 'APPROVED'
    ) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    return product;
  }

  async findAllManage(userId: number, roleName: string) {
    if (roleName === ROLES.ADMIN) {
      return this.reads.findAll();
    }
    return this.reads.findAllByOwner(userId);
  }

  async findOneManage(id: number, userId: number, roleName: string) {
    const product =
      roleName === ROLES.ADMIN
        ? await this.reads.findById(id)
        : await this.reads.findOneByOwner(id, userId);
    if (!product) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    return product;
  }

  async create(dto: CreateProductDto, userId: number) {
    if (dto.brandId) {
      const brand = await this.brandRepository.findById(dto.brandId);
      if (!brand) {
        throw new NotFoundException(this.messageService.t('brandNotFound'));
      }
    }

    for (const categoryId of dto.categoryIds) {
      const category = await this.categoryRepository.findById(categoryId);
      if (!category) {
        throw new NotFoundException(this.messageService.t('categoryNotFound'));
      }
    }

    return this.productRepository.create({
      brandId: dto.brandId,
      isPublic: dto.isPublic,
      ownerId: userId,
      name: dto.name,
      description: dto.description,
      categoryIds: dto.categoryIds,
      variants: dto.variants,
      skus: dto.skus,
    });
  }

  async update(
    id: number,
    dto: UpdateProductDto,
    userId: number,
    roleName: string,
  ) {
    await this.findOneManage(id, userId, roleName);

    if (dto.brandId) {
      const brand = await this.brandRepository.findById(dto.brandId);
      if (!brand) {
        throw new NotFoundException(this.messageService.t('brandNotFound'));
      }
    }

    if (dto.categoryIds !== undefined) {
      for (const categoryId of dto.categoryIds) {
        const category = await this.categoryRepository.findById(categoryId);
        if (!category) {
          throw new NotFoundException(
            this.messageService.t('categoryNotFound'),
          );
        }
      }
    }

    // GĐ5.6: seller đổi tên/mô tả/ảnh/danh mục → sản phẩm về chờ duyệt.
    const before = await this.productRepository.contentSnapshot(id);
    const changed =
      roleName === ROLES.ADMIN
        ? []
        : contentChanges(before, {
            name: dto.name,
            description: dto.description,
            categoryIds: dto.categoryIds,
            skuImages: dto.skus?.map((s) => s.image),
          });
    return this.productRepository.update(id, {
      brandId: dto.brandId,
      isPublic: dto.isPublic,
      ...(changed.length ? { moderationStatus: 'PENDING' as const } : {}),
      updatedById: userId,
      name: dto.name,
      description: dto.description,
      categoryIds: dto.categoryIds,
      variants: dto.variants,
      skus: dto.skus,
    });
  }

  async remove(id: number, userId: number, roleName: string) {
    await this.findOneManage(id, userId, roleName);
    await this.productRepository.softDelete(id);
    return { message: this.messageService.t('deleteSuccess') };
  }

  /** A2.4: Admin duyệt/từ chối sản phẩm. Chỉ đổi `moderationStatus`; quyết định trùng trạng thái hiện tại thì không ghi và không báo lại. */
  async moderate(
    id: number,
    status: 'PENDING' | 'APPROVED' | 'REJECTED',
    note?: string,
  ) {
    const product = await this.reads.findById(id);
    if (!product) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    if (product.moderationStatus === status) return product;
    const changed = await this.productRepository.moderate(id, status);
    const updated = await this.reads.findById(id);
    if (changed && status !== 'PENDING') {
      void this.notificationService.notifyShop(product.sellerId, {
        type: 'PRODUCT',
        title: 'Kiểm duyệt sản phẩm',
        message:
          status === 'APPROVED'
            ? `Sản phẩm "${product.name}" đã được duyệt.`
            : `Sản phẩm "${product.name}" bị từ chối${note ? `: ${note}` : '.'}`,
        referenceId: product.id,
        referenceType: 'PRODUCT',
      });
    }
    return updated;
  }
}
