import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ROLES } from '../../../common/constants/role.constants.js';
import { MessageService } from '../../../core/i18n/messages.js';
import { ReviewRepository } from '../../../domain/repositories/review.repository.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { CreateReviewDto, ReviewReplyDto } from './dto/review.dto.js';

@Injectable()
export class ReviewService {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    private readonly messageService: MessageService,
    private readonly notificationService: NotificationService,
  ) {}

  async findByProduct(productId: number, page = 1, limit = 5) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const [result, summary] = await Promise.all([
      this.reviewRepository.findByProduct(productId, safePage, safeLimit),
      this.reviewRepository.summary({ productId }),
    ]);
    return {
      data: result.rows,
      total: result.total,
      page: safePage,
      limit: safeLimit,
      summary,
    };
  }

  async create(productId: number, dto: CreateReviewDto, user: AuthUser) {
    const existing = await this.reviewRepository.findOneByUserAndProduct(
      user.sub,
      productId,
    );
    if (existing) {
      throw new ConflictException(
        this.messageService.t('orderAlreadyReviewed'),
      );
    }

    // Chỉ người đã nhận hàng (đơn DELIVERED chứa sản phẩm) mới được đánh giá
    const deliveredCount =
      await this.reviewRepository.countDeliveredOrdersWithProduct(
        user.sub,
        productId,
      );
    if (deliveredCount === 0) {
      throw new ForbiddenException(
        this.messageService.t('reviewRequiresDelivery'),
      );
    }

    const review = await this.reviewRepository.create(
      productId,
      user.sub,
      dto.rating,
      dto.content,
      dto.images ?? [],
    );

    // Notify seller
    try {
      const ownerId = await this.reviewRepository.findProductOwner(productId);
      if (ownerId && ownerId !== user.sub) {
        void this.notificationService.notifyShop(ownerId, {
          type: 'REVIEW',
          title: 'Đánh giá mới',
          message: `Sản phẩm của bạn vừa nhận được đánh giá ${dto.rating} sao`,
          referenceId: review.id,
          referenceType: 'REVIEW',
        });
      }
    } catch {
      // Thông báo lỗi không được chặn luồng chính.
    }

    return review;
  }

  async findMine(userId: number) {
    const reviews = await this.reviewRepository.findByUser(userId);
    return reviews.map((review) => {
      const name = review.product.translations.find(
        (t) => t.language.code === 'vi',
      )?.name;
      const image =
        (review.product.skus[0]?.images as string[] | undefined)?.[0] ?? null;
      return {
        id: review.id,
        rating: review.rating,
        content: review.content,
        productId: review.productId,
        createdAt: review.createdAt,
        images: review.images,
        product: {
          id: review.product.id,
          sku: review.product.sku,
          name: name ?? review.product.sku,
          image,
        },
      };
    });
  }

  async remove(id: number, user: AuthUser) {
    const review = await this.reviewRepository.findById(id);
    if (!review) {
      throw new NotFoundException(this.messageService.t('reviewNotFound'));
    }
    if (review.userId !== user.sub && user.roleName !== ROLES.ADMIN) {
      throw new ForbiddenException(this.messageService.t('permissionDenied'));
    }
    await this.reviewRepository.remove(id);
    return { message: this.messageService.t('reviewDeleted') };
  }

  async findAllManage(userId: number, roleName: string, page = 1, limit = 10) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const { rows, total } = await this.reviewRepository.findBySellerProducts(
      userId,
      roleName,
      safePage,
      safeLimit,
    );
    return {
      data: rows.map((review) => {
        const vi = review.product.translations.find(
          (t) => t.language.code === 'vi',
        );
        return {
          id: review.id,
          rating: review.rating,
          content: review.content,
          productId: review.productId,
          userId: review.userId,
          createdAt: review.createdAt,
          updatedAt: review.updatedAt,
          replyContent: review.replyContent,
          repliedAt: review.repliedAt,
          images: review.images,
          user: review.user,
          product: {
            id: review.product.id,
            sku: review.product.sku,
            name: vi?.name ?? review.product.sku,
            image:
              (review.product.skus[0]?.images as string[] | undefined)?.[0] ??
              null,
          },
        };
      }),
      total,
      page: safePage,
      limit: safeLimit,
    };
  }

  async reply(id: number, dto: ReviewReplyDto, user: AuthUser) {
    const review = await this.reviewRepository.findById(id);
    if (!review) {
      throw new NotFoundException(this.messageService.t('reviewNotFound'));
    }
    if (user.roleName !== ROLES.ADMIN) {
      const ownerId = await this.reviewRepository.findProductOwner(
        review.productId,
      );
      if (ownerId !== user.sub) {
        throw new ForbiddenException(this.messageService.t('notProductOwner'));
      }
    }
    const updated = await this.reviewRepository.reply(id, dto.content);

    // Notify buyer
    try {
      if (review.userId !== user.sub) {
        void this.notificationService.notify({
          userId: review.userId,
          type: 'REVIEW',
          title: 'Phản hồi đánh giá',
          message: `Người bán đã phản hồi đánh giá của bạn`,
          referenceId: review.id,
          referenceType: 'REVIEW',
        });
      }
    } catch {
      // Thông báo lỗi không được chặn luồng chính.
    }

    return updated;
  }
}
