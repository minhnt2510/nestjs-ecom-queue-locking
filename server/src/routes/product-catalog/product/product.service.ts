import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  contentChanges,
  parseAttributeFilter,
} from '../../../shared/catalog/content-version.js';
import { ROLES } from '../../../shared/constants/role.constants.js';
import { MessageService } from '../../../shared/messages/index.js';
import { BrandRepository } from '../../../shared/repositories/brand.repository.js';
import { CategoryRepository } from '../../../shared/repositories/category.repository.js';
import { LanguageRepository } from '../../../shared/repositories/language.repository.js';
import { ProductRepository } from '../../../shared/repositories/product.repository.js';
import { AnalyticsService } from '../../finance-analytics/analytics/analytics.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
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
      minRating: query.minRating,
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
        if (
          c.parentCategoryId &&
          ids.has(c.parentCategoryId) &&
          !ids.has(c.id)
        ) {
          ids.add(c.id);
          changed = true;
        }
      }
    }
    return [...ids];
  }

  async findPublicById(id: number) {
    const product = await this.productRepository.findById(id);
    if (
      !product ||
      !product.isPublic ||
      product.moderationStatus !== 'APPROVED'
    ) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    // Đếm lượt xem — lỗi không được làm hỏng trang chi tiết
    try {
      await this.analyticsService.trackView(id);
    } catch (err) {
      this.logger.warn(
        `trackView fail product ${id}: ${(err as Error).message}`,
      );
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
      // GĐ5.6: nháp luôn ẩn cho tới khi đăng (tay hoặc theo giờ hẹn).
      isPublic: dto.isDraft ? false : dto.isPublic,
      isDraft: dto.isDraft,
      publishAt: dto.isDraft ? (dto.publishAt ?? null) : null,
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

  async update(
    id: number,
    dto: UpdateProductDto,
    userId: number,
    roleName: string,
  ) {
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
          throw new NotFoundException(
            this.messageService.t('categoryNotFound'),
          );
        }
      }
    }

    if (dto.translations !== undefined) {
      for (const translation of dto.translations) {
        const language = await this.languageRepository.findById(
          translation.languageId,
        );
        if (!language) {
          throw new NotFoundException(
            this.messageService.t('languageNotFound'),
          );
        }
      }
    }

    // GĐ5.6: seller đổi tên/mô tả/ảnh/danh mục → về chờ duyệt, tăng phiên bản nội dung (admin duyệt theo phiên bản — Codex A2.5).
    const before = await this.productRepository.contentSnapshot(id);
    const changed =
      roleName === ROLES.ADMIN
        ? []
        : contentChanges(before, {
            translations: dto.translations,
            categoryIds: dto.categoryIds,
            skuImages: dto.skus?.map((s) => s.images ?? []),
          });
    const draft = dto.isDraft ?? before.isDraft;
    return this.productRepository.update(id, {
      basePrice: dto.basePrice,
      virtualPrice: dto.virtualPrice,
      brandId: dto.brandId,
      isPublic: draft
        ? false
        : dto.isDraft === false && before.isDraft
          ? (dto.isPublic ?? true)
          : dto.isPublic,
      isDraft: dto.isDraft,
      publishAt: dto.isDraft === false ? null : dto.publishAt,
      ...(changed.length
        ? { moderationStatus: 'PENDING' as const, bumpContentVersion: true }
        : {}),
      updatedById: userId,
      brandName: dto.brandId
        ? ((await this.brandRepository.findById(dto.brandId))?.translations[0]
            ?.name ?? '')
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
  /**
   * A2.4–A2.5: duyệt/từ chối đúng phiên bản nội dung Admin đang xem. Chỉ đổi `moderationStatus`
   * (giá, tồn, nội dung giữ nguyên). Phiên bản đã cũ → 409; quyết định trùng trạng thái hiện tại thì không
   * ghi và không gửi lại thông báo.
   */
  async moderate(
    id: number,
    status: 'PENDING' | 'APPROVED' | 'REJECTED',
    contentVersion: number,
    note?: string,
  ) {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundException(this.messageService.t('productNotFound'));
    }
    const staleMessage = (v: number) =>
      `Seller đã sửa nội dung sản phẩm (phiên bản hiện tại v${v}, bạn đang xem v${contentVersion}). Tải lại để xem bản mới trước khi duyệt.`;
    if (product.contentVersion !== contentVersion)
      throw new ConflictException(staleMessage(product.contentVersion));
    if (product.moderationStatus === status) return product;

    const changed = await this.productRepository.moderate(
      id,
      contentVersion,
      status,
    );
    if (!changed) {
      const now = await this.productRepository.findById(id);
      if (now && now.contentVersion !== contentVersion)
        throw new ConflictException(staleMessage(now.contentVersion));
      return now; // Admin khác vừa ra cùng quyết định
    }
    const updated = await this.productRepository.findById(id);

    if (updated?.createdById && status !== 'PENDING') {
      const name = product.translations[0]?.name ?? product.sku;
      void this.notificationService.notifyShop(updated.createdById, {
        type: 'PRODUCT',
        title: 'Kiểm duyệt sản phẩm',
        message:
          status === 'APPROVED'
            ? `Sản phẩm "${name}" (phiên bản v${contentVersion}) đã được duyệt.`
            : `Sản phẩm "${name}" (phiên bản v${contentVersion}) bị từ chối${note ? `: ${note}` : '.'}`,
        referenceId: product.id,
        referenceType: 'PRODUCT',
      });
    }

    return updated;
  }
}
