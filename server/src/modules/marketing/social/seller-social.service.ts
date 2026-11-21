import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { JobRunnerService } from '../../../core/jobs/job-runner.service.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import type {
  CreateSellerPostDto,
  UpdateSellerPostDto,
} from './dto/seller-social.dto.js';
import { POST_INCLUDE } from './seller-social.types.js';

type PostProduct = {
  id: number;
  name: string;
  price: number;
  image: string | null;
};

/** Không trả danh sách người đã thích ra API (chỉ trả `liked` của người xem). */
/** Bỏ danh sách người thích khỏi dữ liệu trả ra, chỉ giữ số lượt thích. */
function withoutLikers<T extends object>(
  post: T,
): Omit<T, 'likedUserIds'> & { likesCount: number } {
  const rest: T & { likedUserIds?: number[] } = { ...post };
  const likesCount = rest.likedUserIds?.length ?? 0;
  delete rest.likedUserIds;
  return { ...rest, likesCount };
}

@Injectable()
export class SellerSocialService {
  private readonly logger = new Logger(SellerSocialService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly jobs: JobRunnerService,
  ) {}

  private async notifyFollowers(post: {
    id: number;
    sellerId: number;
    content: string;
    seller: unknown;
  }) {
    const followers = await this.prisma.sellerFollow.findMany({
      where: { sellerId: post.sellerId },
      select: { followerId: true },
    });
    const seller = post.seller as {
      shop?: { name?: string | null } | null;
      name?: string;
    };
    const shopName = seller.shop?.name ?? seller.name;
    const preview =
      post.content.slice(0, 80) + (post.content.length > 80 ? '...' : '');
    await Promise.all(
      followers.map((f) =>
        this.notificationService.notify({
          userId: f.followerId,
          type: 'PRODUCT',
          title: `${shopName} vừa đăng bài mới`,
          message: preview,
          referenceId: post.id,
          referenceType: 'SELLER_POST',
        }),
      ),
    );
  }

  /** GĐ7.5: kiểm sản phẩm thuộc shop, gộp productId cũ + productIds (giữ thứ tự, bỏ trùng). */
  private async resolveProductIds(
    sellerId: number,
    productId?: number | null,
    productIds?: number[],
  ) {
    const ids = [
      ...new Set([...(productId ? [productId] : []), ...(productIds ?? [])]),
    ].slice(0, 6);
    if (!ids.length) return ids;
    const owned = await this.prisma.product.count({
      where: { id: { in: ids }, sellerId: sellerId, deletedAt: null },
    });
    if (owned !== ids.length)
      throw new NotFoundException(
        'Sản phẩm không hợp lệ hoặc không thuộc shop của bạn',
      );
    return ids;
  }

  /** GĐ7.5: gắn danh sách sản phẩm của bài (tên, giá, ảnh) và trạng thái đã thích của người xem. */
  async enrich<T extends { id: number; productIds: number[] }>(
    posts: T[],
    viewerId?: number,
  ) {
    const ids = [...new Set(posts.flatMap((p) => p.productIds))];
    const products = ids.length
      ? await this.prisma.product.findMany({
          where: { id: { in: ids }, deletedAt: null },
          select: {
            id: true,
            name: true,
            skus: {
              orderBy: { id: 'asc' },
              select: { image: true, price: true },
              where: { deletedAt: null },
              take: 1,
            },
          },
        })
      : [];
    const byId = new Map<number, PostProduct>(
      products.map((p) => [
        p.id,
        {
          id: p.id,
          name: p.name,
          price: p.skus[0]?.price ?? 0,
          image: p.skus[0]?.image ?? null,
        },
      ]),
    );
    const liked =
      viewerId && posts.length
        ? new Set(
            (
              await this.prisma.sellerPost.findMany({
                where: {
                  id: { in: posts.map((p) => p.id) },
                  likedUserIds: { has: viewerId },
                },
                select: { id: true },
              })
            ).map((l) => l.id),
          )
        : new Set<number>();
    const commentRows = posts.length
      ? await this.prisma.sellerPostComment.groupBy({
          by: ['postId'],
          where: { postId: { in: posts.map((p) => p.id) } },
          _count: { _all: true },
        })
      : [];
    const commentCount = new Map(
      commentRows.map((r) => [r.postId, r._count._all]),
    );
    return posts.map((p) => ({
      ...withoutLikers(p),
      commentsCount: commentCount.get(p.id) ?? 0,
      products: p.productIds
        .map((id) => byId.get(id))
        .filter((x): x is PostProduct => !!x),
      liked: liked.has(p.id),
    }));
  }

  // ── FOLLOW ────────────────────────────────────────────────────────────────

  // ── POSTS ─────────────────────────────────────────────────────────────────

  async createPost(dto: CreateSellerPostDto, user: AuthUser) {
    const productIds = await this.resolveProductIds(
      user.sub,
      dto.productId,
      dto.productIds,
    );
    const post = await this.prisma.sellerPost.create({
      data: {
        sellerId: user.sub,
        content: dto.content,
        images: dto.images ?? [],
        productIds,
      },
      include: POST_INCLUDE,
    });
    await this.notifyFollowers(post);
    return (await this.enrich([post]))[0];
  }

  /** Bài của shop kèm lượt thích (không còn đo lượt bấm / đơn từ bài). */
  async getMyPosts(sellerId: number, page: number, limit: number) {
    const [data, total] = await Promise.all([
      this.prisma.sellerPost.findMany({
        where: { sellerId, deletedAt: null },
        include: POST_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.sellerPost.count({ where: { sellerId, deletedAt: null } }),
    ]);
    const enriched = await this.enrich(data);
    return {
      data: enriched,
      total,
      page,
      limit,
    };
  }

  async updatePost(postId: number, dto: UpdateSellerPostDto, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
    });
    if (!post || post.deletedAt)
      throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub)
      throw new ForbiddenException('Không có quyền sửa bài đăng này');

    const productsChanged =
      dto.productId !== undefined || dto.productIds !== undefined;
    const productIds = productsChanged
      ? await this.resolveProductIds(
          user.sub,
          dto.productId === undefined ? undefined : dto.productId,
          dto.productIds ??
            (dto.productId === undefined ? post.productIds : []),
        )
      : post.productIds;

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: {
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.images !== undefined ? { images: dto.images } : {}),
        ...(productsChanged ? { productIds } : {}),
      },
      include: POST_INCLUDE,
    });
    return (await this.enrich([updated]))[0];
  }

  /** GĐ7.5: thích / bỏ thích — mỗi người một lượt (SellerPost.likedUserIds), đếm trong cùng câu lệnh. */
  async likePost(postId: number, userId: number) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
    });
    if (!post || post.deletedAt)
      throw new NotFoundException('Bài đăng không tồn tại');
    // Bật/tắt thích trong một câu UPDATE (khóa dòng): mỗi người thích một bài tối đa một lần.
    const [row] = await this.prisma.$queryRaw<
      Array<{ id: number; likesCount: number; liked: boolean }>
    >`
      UPDATE "SellerPost"
         SET "likedUserIds" = CASE WHEN ${userId}::int = ANY("likedUserIds")
                                   THEN array_remove("likedUserIds", ${userId}::int)
                                   ELSE array_append("likedUserIds", ${userId}::int) END
       WHERE "id" = ${postId}
   RETURNING "id", cardinality("likedUserIds") AS "likesCount", ${userId}::int = ANY("likedUserIds") AS "liked"`;
    return row;
  }

  async deletePost(postId: number, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
    });
    if (!post) throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub)
      throw new ForbiddenException('Không có quyền xóa bài này');

    await this.prisma.sellerPost.update({
      where: { id: postId },
      data: { deletedAt: new Date() },
    });
    return { success: true };
  }

  // ── FEED (TIER 3 TAB SEGMENTATION & DIVERSITY ALGORITHM) ─────────────────

  // ── EXPLORE ───────────────────────────────────────────────────────────────
}
