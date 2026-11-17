import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  OnModuleInit,
} from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import type {
  CreateSellerPostDto,
  UpdateSellerPostDto,
} from './dto/seller-social.dto.js';
import { POST_INCLUDE } from './seller-social.types.js';
const MAX_SCHEDULE_DAYS = 30;

type PostProduct = {
  id: number;
  name: string;
  price: number;
  image: string | null;
};

/** Không trả danh sách người đã thích ra API (chỉ trả `liked` của người xem). */
function withoutLikers<T extends object>(post: T): Omit<T, 'likedUserIds'> {
  const rest: T & { likedUserIds?: number[] } = { ...post };
  delete rest.likedUserIds;
  return rest;
}

@Injectable()
export class SellerSocialService implements OnModuleInit {
  private readonly logger = new Logger(SellerSocialService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly jobs: JobRunnerService,
  ) {}

  onModuleInit() {
    // GĐ7.5: đăng bài hẹn giờ đúng giờ (1 phút/lần) và báo follower lúc đó.
    this.jobs.registerRecurring('post:publish', 60_000, async () => {
      await this.publishDue();
    });
  }

  /** Đăng các bài hẹn giờ đã tới giờ. Dòng nào đổi được publishedAt mới gửi thông báo (không gửi trùng). */
  async publishDue(now = new Date()) {
    const due = await this.prisma.sellerPost.findMany({
      where: { deletedAt: null, publishedAt: null, publishAt: { lte: now } },
      select: { id: true },
      take: 50,
    });
    for (const { id } of due) {
      const set = await this.prisma.sellerPost.updateMany({
        where: { id, publishedAt: null },
        data: { publishedAt: now },
      });
      if (set.count !== 1) continue;
      const post = await this.prisma.sellerPost.findUnique({
        where: { id },
        include: POST_INCLUDE,
      });
      if (post) await this.notifyFollowers(post);
    }
    if (due.length) this.logger.log(`Đăng ${due.length} bài hẹn giờ`);
  }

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
    const seller = post.seller as { shopName?: string | null; name?: string };
    const shopName = seller.shopName ?? seller.name;
    const preview =
      post.content.slice(0, 80) + (post.content.length > 80 ? '...' : '');
    await Promise.all(
      followers.map((f) =>
        this.notificationService.notify({
          userId: f.followerId,
          type: 'PRODUCT',
          title: `🏪 ${shopName} vừa đăng bài mới`,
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
      where: { id: { in: ids }, createdById: sellerId, deletedAt: null },
    });
    if (owned !== ids.length)
      throw new NotFoundException(
        'Sản phẩm không hợp lệ hoặc không thuộc shop của bạn',
      );
    return ids;
  }

  private assertPublishAt(publishAt: Date) {
    const ms = publishAt.getTime() - Date.now();
    if (ms <= 60_000)
      throw new BadRequestException(
        'Giờ đăng phải sau thời điểm hiện tại ít nhất 1 phút.',
      );
    if (ms > MAX_SCHEDULE_DAYS * 86_400_000)
      throw new BadRequestException(
        `Chỉ hẹn giờ trong vòng ${MAX_SCHEDULE_DAYS} ngày.`,
      );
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
            basePrice: true,
            translations: { select: { name: true }, take: 1 },
            skus: {
              orderBy: { id: 'asc' },
              select: { images: true, price: true },
              where: { deletedAt: null },
              take: 1,
            },
          },
        })
      : [];
    const byId = new Map<number, PostProduct>(
      products.map((p) => {
        const imgs = Array.isArray(p.skus[0]?.images)
          ? (p.skus[0].images as string[])
          : [];
        return [
          p.id,
          {
            id: p.id,
            name: p.translations[0]?.name ?? `Sản phẩm #${p.id}`,
            price: p.skus[0]?.price ?? p.basePrice,
            image: imgs[0] ?? null,
          },
        ];
      }),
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
    return posts.map((p) => ({
      ...withoutLikers(p),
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
    const publishAt = dto.publishAt ? new Date(dto.publishAt) : null;
    const scheduled = !!publishAt;
    if (publishAt) this.assertPublishAt(publishAt);
    const post = await this.prisma.sellerPost.create({
      data: {
        sellerId: user.sub,
        type: dto.type as any,
        content: dto.content,
        images: dto.images ?? [],
        productId: productIds[0] ?? null,
        productIds,
        publishAt,
        publishedAt: scheduled ? null : new Date(),
      },
      include: POST_INCLUDE,
    });
    // Đăng ngay thì báo follower luôn; hẹn giờ thì job post:publish báo lúc đăng.
    if (!scheduled) await this.notifyFollowers(post);
    return (await this.enrich([post]))[0];
  }

  /** Bài của shop kèm số liệu GĐ7.6: lượt bấm, số đơn và doanh thu từ bài (đơn có ref, không tính đơn hủy). */
  async getMyPosts(sellerId: number, page: number, limit: number) {
    const [data, total] = await Promise.all([
      this.prisma.sellerPost.findMany({
        where: { sellerId, deletedAt: null },
        include: POST_INCLUDE,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.sellerPost.count({ where: { sellerId, deletedAt: null } }),
    ]);
    const stats = data.length
      ? await this.prisma.order.groupBy({
          by: ['refPostId'],
          where: {
            refPostId: { in: data.map((p) => p.id) },
            createdById: sellerId,
            deletedAt: null,
            status: { not: 'CANCELLED' },
          },
          _count: { _all: true },
          _sum: { totalAmount: true },
        })
      : [];
    const statOf = new Map(
      stats.map((s) => [
        s.refPostId,
        { orders: s._count._all, revenue: s._sum.totalAmount ?? 0 },
      ]),
    );
    const enriched = await this.enrich(data);
    return {
      data: enriched.map((p) => ({
        ...p,
        stats: {
          clicks: p.clickCount,
          likes: p.likesCount,
          ...(statOf.get(p.id) ?? { orders: 0, revenue: 0 }),
        },
        scheduled: !p.publishedAt,
      })),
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
    let schedule: { publishAt: Date | null; publishedAt?: Date } | undefined;
    if (dto.publishAt !== undefined) {
      if (post.publishedAt)
        throw new BadRequestException('Bài đã đăng, không đổi giờ đăng được.');
      const at = dto.publishAt ? new Date(dto.publishAt) : null;
      if (at) this.assertPublishAt(at);
      schedule = at
        ? { publishAt: at }
        : { publishAt: null, publishedAt: new Date() };
    }

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: {
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.images !== undefined ? { images: dto.images } : {}),
        ...(productsChanged
          ? { productIds, productId: productIds[0] ?? null }
          : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
        ...(schedule ?? {}),
      },
      include: POST_INCLUDE,
    });
    // Bỏ hẹn giờ để đăng ngay: báo follower lúc này.
    if (schedule && !schedule.publishAt) await this.notifyFollowers(updated);
    return (await this.enrich([updated]))[0];
  }

  async togglePin(postId: number, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
    });
    if (!post || post.deletedAt)
      throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub)
      throw new ForbiddenException('Không có quyền ghim bài đăng này');

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: { isPinned: !post.isPinned },
      include: POST_INCLUDE,
    });
    return withoutLikers(updated);
  }

  /** GĐ7.5: thích / bỏ thích — mỗi người một lượt (SellerPost.likedUserIds), đếm trong cùng câu lệnh. */
  async likePost(postId: number, userId: number) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
    });
    if (!post || post.deletedAt || !post.publishedAt)
      throw new NotFoundException('Bài đăng không tồn tại');
    // Bật/tắt thích trong một câu UPDATE (khóa dòng): mỗi người thích một bài tối đa một lần.
    const [row] = await this.prisma.$queryRaw<
      Array<{ id: number; likesCount: number; liked: boolean }>
    >`
      UPDATE "SellerPost"
         SET "likesCount" = GREATEST(0, "likesCount" + CASE WHEN ${userId}::int = ANY("likedUserIds") THEN -1 ELSE 1 END),
             "likedUserIds" = CASE WHEN ${userId}::int = ANY("likedUserIds")
                                   THEN array_remove("likedUserIds", ${userId}::int)
                                   ELSE array_append("likedUserIds", ${userId}::int) END
       WHERE "id" = ${postId}
   RETURNING "id", "likesCount", ${userId}::int = ANY("likedUserIds") AS "liked"`;
    return row;
  }

  /** GĐ7.6: đếm lượt bấm sản phẩm từ bài đăng (công khai). */
  async clickPost(postId: number, productId?: number) {
    const set = await this.prisma.sellerPost.updateMany({
      where: {
        id: postId,
        deletedAt: null,
        publishedAt: { not: null },
        ...(productId ? { productIds: { has: productId } } : {}),
      },
      data: { clickCount: { increment: 1 } },
    });
    return { counted: set.count === 1 };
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
