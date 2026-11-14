import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { AiService } from '../../ai-services/ai/ai.service.js';

/** Ít hơn ngần này đánh giá thì chưa tóm tắt (tóm tắt 1–2 đánh giá dễ thành nói quá). */
export const REVIEW_SUMMARY_MIN_REVIEWS = 3;
/** Số đánh giá mới nhất đưa cho AI đọc. */
const REVIEW_SUMMARY_SAMPLE = 60;

export type ReviewSummaryStatus =
  'READY' | 'UPDATING' | 'PENDING' | 'NOT_ENOUGH';

/**
 * "Khách hàng nói gì": AI tóm tắt đánh giá của một sản phẩm, lưu ở ProductReviewSummary.
 * Lượt xem không gọi AI trực tiếp: khi số đánh giá khác bản đã lưu, hệ thống xếp một job nền
 * (dedupeKey theo sản phẩm + số đánh giá) nên nhiều người xem cùng lúc vẫn chỉ gọi AI một lần.
 */
@Injectable()
export class ReviewSummaryService implements OnModuleInit {
  private readonly logger = new Logger(ReviewSummaryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly ai: AiService,
  ) {}

  onModuleInit() {
    this.jobs.register('review:summarize', async (payload) => {
      await this.regenerate((payload as { productId: number }).productId);
    });
  }

  async getSummary(productId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm.');
    const [agg, cached] = await Promise.all([
      this.prisma.review.aggregate({
        where: { productId },
        _count: { _all: true },
        _avg: { rating: true },
      }),
      this.prisma.productReviewSummary.findUnique({ where: { productId } }),
    ]);
    const reviewCount = agg._count._all;
    const averageRating = Math.round((agg._avg.rating ?? 0) * 10) / 10;
    const empty = {
      reviewCount,
      averageRating,
      summary: null,
      pros: [] as string[],
      cons: [] as string[],
      updatedAt: null,
    };

    if (reviewCount < REVIEW_SUMMARY_MIN_REVIEWS)
      return { status: 'NOT_ENOUGH' as ReviewSummaryStatus, ...empty };
    if (cached && cached.reviewCount === reviewCount)
      return {
        status: 'READY' as ReviewSummaryStatus,
        ...this.view(cached, reviewCount, averageRating),
      };

    await this.jobs.enqueue(
      'review:summarize',
      { productId },
      {
        dedupeKey: `review-summary:${productId}:${reviewCount}`,
        maxAttempts: 2,
      },
    );
    if (cached)
      return {
        status: 'UPDATING' as ReviewSummaryStatus,
        ...this.view(cached, reviewCount, averageRating),
      };
    return { status: 'PENDING' as ReviewSummaryStatus, ...empty };
  }

  /** Job nền: đọc các đánh giá mới nhất, nhờ AI tóm tắt, lưu kèm số đánh giá lúc tóm tắt. */
  async regenerate(productId: number) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        createdById: true,
        translations: {
          where: { deletedAt: null },
          select: { name: true },
          take: 1,
        },
      },
    });
    if (!product) return;
    const [agg, reviews] = await Promise.all([
      this.prisma.review.aggregate({
        where: { productId },
        _count: { _all: true },
        _avg: { rating: true },
      }),
      this.prisma.review.findMany({
        where: { productId },
        select: { rating: true, content: true },
        orderBy: { createdAt: 'desc' },
        take: REVIEW_SUMMARY_SAMPLE,
      }),
    ]);
    const reviewCount = agg._count._all;
    if (reviewCount < REVIEW_SUMMARY_MIN_REVIEWS) return;
    const averageRating = Math.round((agg._avg.rating ?? 0) * 10) / 10;
    const result = await this.ai.summarizeProductReviews(product.createdById, {
      productName: product.translations[0]?.name ?? `Sản phẩm #${productId}`,
      averageRating,
      reviews: reviews.map((r) => ({
        rating: r.rating,
        content: r.content.slice(0, 400),
      })),
    });
    if (!result) {
      // AI chưa khả dụng: giữ bản cũ (nếu có). Lần có đánh giá mới sẽ thử lại.
      this.logger.warn(
        `Chưa tóm tắt được đánh giá sản phẩm #${productId}: AI không trả lời`,
      );
      return;
    }
    const data = {
      reviewCount,
      averageRating,
      summary: result.summary,
      pros: result.pros,
      cons: result.cons,
      model: result.model,
    };
    await this.prisma.productReviewSummary.upsert({
      where: { productId },
      create: { productId, ...data },
      update: data,
    });
  }

  private view(
    s: { summary: string; pros: string[]; cons: string[]; updatedAt: Date },
    reviewCount: number,
    averageRating: number,
  ) {
    return {
      reviewCount,
      averageRating,
      summary: s.summary,
      pros: s.pros,
      cons: s.cons,
      updatedAt: s.updatedAt.toISOString(),
    };
  }
}
