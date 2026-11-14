import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  BROADCAST_LIMITS,
  SEGMENT_LABEL,
  SEGMENTS,
  segmentsOf,
  withinCooldown,
  type Segment,
} from './customers.core.js';

export interface CustomerQuery {
  q?: string;
  segment?: Segment;
  sort?: 'spent' | 'orders' | 'lastOrder';
  page: number;
  limit: number;
}

export interface BroadcastInput {
  segment: Segment;
  kind: 'NOTICE' | 'VOUCHER';
  promotionId?: number;
  title: string;
  message: string;
}

export interface CustomerRow {
  userId: number;
  name: string;
  email: string;
  avatar: string | null;
  orders: number;
  spent: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
  following: boolean;
  segments: Segment[];
}

/**
 * Khách hàng của shop (GĐ7.1–7.4): danh sách + chỉ số, nhóm tự động, gửi tin/voucher theo nhóm qua job,
 * hồ sơ khách mở từ chat. Đơn tính cho khách = đơn của shop chưa hủy.
 */
@Injectable()
export class CustomersService implements OnModuleInit {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.register('broadcast:send', (payload) =>
      this.send((payload as { broadcastId: number }).broadcastId),
    );
  }

  // ---------- 7.1 / 7.2 ----------

  private async allCustomers(
    shopId: number,
    now = new Date(),
  ): Promise<CustomerRow[]> {
    const [grouped, follows] = await Promise.all([
      this.prisma.order.groupBy({
        by: ['userId'],
        where: {
          createdById: shopId,
          deletedAt: null,
          status: { not: 'CANCELLED' },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
        _min: { createdAt: true },
        _max: { createdAt: true },
      }),
      this.prisma.sellerFollow.findMany({
        where: { sellerId: shopId },
        select: { followerId: true },
      }),
    ]);
    const followSet = new Set(follows.map((f) => f.followerId));
    const ids = [
      ...new Set([...grouped.map((g) => g.userId), ...followSet]),
    ].filter((id) => id !== shopId);
    const users = ids.length
      ? await this.prisma.user.findMany({
          where: { id: { in: ids }, deletedAt: null },
          select: { id: true, name: true, email: true, avatar: true },
        })
      : [];
    const statOf = new Map(grouped.map((g) => [g.userId, g]));
    return users.map((u) => {
      const g = statOf.get(u.id);
      const stats = {
        orders: g?._count._all ?? 0,
        spent: g?._sum.totalAmount ?? 0,
        lastOrderAt: g?._max.createdAt ?? null,
        following: followSet.has(u.id),
      };
      return {
        userId: u.id,
        name: u.name,
        email: u.email,
        avatar: u.avatar,
        firstOrderAt: g?._min.createdAt ?? null,
        ...stats,
        segments: segmentsOf(stats, now),
      };
    });
  }

  async list(shopId: number, query: CustomerQuery) {
    const all = await this.allCustomers(shopId);
    const q = query.q?.trim().toLowerCase();
    let rows = all.filter(
      (c) =>
        (!query.segment || c.segments.includes(query.segment)) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)),
    );
    const sort = query.sort ?? 'spent';
    rows = rows.sort((a, b) =>
      sort === 'orders'
        ? b.orders - a.orders
        : sort === 'lastOrder'
          ? (b.lastOrderAt?.getTime() ?? 0) - (a.lastOrderAt?.getTime() ?? 0)
          : b.spent - a.spent,
    );
    const counts = Object.fromEntries(
      SEGMENTS.map((s) => [
        s,
        all.filter((c) => c.segments.includes(s)).length,
      ]),
    ) as Record<Segment, number>;
    return {
      items: rows.slice(
        (query.page - 1) * query.limit,
        query.page * query.limit,
      ),
      total: rows.length,
      page: query.page,
      limit: query.limit,
      segments: SEGMENTS.map((s) => ({
        key: s,
        label: SEGMENT_LABEL[s],
        count: counts[s],
      })),
    };
  }

  // ---------- 7.4 ----------

  /** Hồ sơ một khách (mở từ chat). Chỉ khách có quan hệ với shop: đã mua, đang theo dõi hoặc đã nhắn tin. */
  async profile(shopId: number, userId: number) {
    const [user, follow, conversation, orders] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          createdAt: true,
        },
      }),
      this.prisma.sellerFollow.findUnique({
        where: {
          followerId_sellerId: { followerId: userId, sellerId: shopId },
        },
      }),
      this.prisma.conversation.findUnique({
        where: { buyerId_sellerId: { buyerId: userId, sellerId: shopId } },
        select: { id: true },
      }),
      this.prisma.order.findMany({
        where: { createdById: shopId, userId, deletedAt: null },
        select: {
          id: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          _count: { select: { snapshots: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    if (!user || (!follow && !conversation && orders.length === 0))
      throw new NotFoundException('Không tìm thấy khách hàng của shop.');
    const counted = orders.filter((o) => o.status !== 'CANCELLED');
    const stats = {
      orders: counted.length,
      spent: counted.reduce((s, o) => s + o.totalAmount, 0),
      lastOrderAt: counted[0]?.createdAt ?? null,
      following: !!follow,
    };
    const returned = orders.filter((o) => o.status === 'RETURNED').length;
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;
    return {
      ...user,
      ...stats,
      firstOrderAt: counted[counted.length - 1]?.createdAt ?? null,
      cancelledOrders: cancelled,
      returnedOrders: returned,
      segments: segmentsOf(stats).map((s) => ({
        key: s,
        label: SEGMENT_LABEL[s],
      })),
      recentOrders: orders
        .slice(0, 5)
        .map((o) => ({
          id: o.id,
          status: o.status,
          totalAmount: o.totalAmount,
          createdAt: o.createdAt,
          items: o._count.snapshots,
        })),
    };
  }

  // ---------- 7.3 ----------

  async listBroadcasts(shopId: number) {
    return this.prisma.shopBroadcast.findMany({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async createBroadcast(shopId: number, dto: BroadcastInput, actorId: number) {
    const since = new Date(Date.now() - 86_400_000);
    const today = await this.prisma.shopBroadcast.count({
      where: { shopId, createdAt: { gte: since } },
    });
    if (today >= BROADCAST_LIMITS.perShopPerDay) {
      throw new BadRequestException(
        `Mỗi shop gửi tối đa ${BROADCAST_LIMITS.perShopPerDay} lượt trong 24 giờ.`,
      );
    }
    let message = dto.message.trim();
    if (dto.kind === 'VOUCHER') {
      if (!dto.promotionId)
        throw new BadRequestException('Chọn voucher để gửi.');
      const now = new Date();
      const promo = await this.prisma.promotion.findFirst({
        where: {
          id: dto.promotionId,
          createdById: shopId,
          type: 'VOUCHER',
          deletedAt: null,
          isActive: true,
          code: { not: null },
          AND: [{ OR: [{ endAt: null }, { endAt: { gt: now } }] }],
        },
        select: { code: true, name: true },
      });
      if (!promo)
        throw new BadRequestException(
          'Voucher không thuộc shop, đã hết hạn hoặc đang tắt.',
        );
      if (!message.includes(promo.code!))
        message = `${message}\nMã: ${promo.code}`;
    }
    const recipients = (await this.allCustomers(shopId)).filter((c) =>
      c.segments.includes(dto.segment),
    );
    if (!recipients.length)
      throw new BadRequestException('Nhóm khách này hiện chưa có ai.');
    if (recipients.length > BROADCAST_LIMITS.maxRecipients) {
      throw new BadRequestException(
        `Nhóm có ${recipients.length} khách, vượt giới hạn ${BROADCAST_LIMITS.maxRecipients} người mỗi lượt.`,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.shopBroadcast.create({
        data: {
          shopId,
          segment: dto.segment,
          kind: dto.kind,
          promotionId: dto.kind === 'VOUCHER' ? dto.promotionId! : null,
          title: dto.title.trim(),
          message,
          recipientCount: recipients.length,
          createdById: actorId,
        },
      });
      await this.jobs.enqueue(
        'broadcast:send',
        { broadcastId: b.id },
        { dedupeKey: `broadcast:${b.id}`, maxAttempts: 5 },
        tx,
      );
      return b;
    });
  }

  /** Job: gửi lần lượt; khách đã nhận tin của shop trong 72 giờ thì bỏ qua. Chạy lại sau lỗi không gửi trùng. */
  private async send(broadcastId: number) {
    const b = await this.prisma.shopBroadcast.findUnique({
      where: { id: broadcastId },
    });
    if (!b || b.status === 'DONE') return;
    await this.prisma.shopBroadcast.update({
      where: { id: b.id },
      data: { status: 'SENDING' },
    });
    try {
      const recipients = (await this.allCustomers(b.shopId))
        .filter((c) => c.segments.includes(b.segment as Segment))
        .slice(0, BROADCAST_LIMITS.maxRecipients);
      const done = new Set(
        (
          await this.prisma.shopBroadcastRecipient.findMany({
            where: { broadcastId: b.id },
            select: { userId: true },
          })
        ).map((r) => r.userId),
      );
      for (const c of recipients) {
        if (done.has(c.userId)) continue;
        const last = await this.prisma.shopBroadcastRecipient.findFirst({
          where: {
            userId: c.userId,
            status: 'SENT',
            broadcastId: { not: b.id },
            broadcast: { shopId: b.shopId },
          },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        });
        const skip = withinCooldown(last?.createdAt);
        const inserted = await this.prisma.shopBroadcastRecipient.createMany({
          data: [
            {
              broadcastId: b.id,
              userId: c.userId,
              status: skip ? 'SKIPPED_RECENT' : 'SENT',
            },
          ],
          skipDuplicates: true,
        });
        if (inserted.count === 1 && !skip) {
          await this.notifications.notify({
            userId: c.userId,
            type: b.kind === 'VOUCHER' ? 'PROMOTION' : 'SYSTEM',
            title: b.title,
            message: b.message,
            referenceId: b.shopId,
            referenceType: 'SHOP',
          });
        }
      }
      const [sent, skipped] = await Promise.all([
        this.prisma.shopBroadcastRecipient.count({
          where: { broadcastId: b.id, status: 'SENT' },
        }),
        this.prisma.shopBroadcastRecipient.count({
          where: { broadcastId: b.id, status: 'SKIPPED_RECENT' },
        }),
      ]);
      await this.prisma.shopBroadcast.update({
        where: { id: b.id },
        data: {
          status: 'DONE',
          sentCount: sent,
          skippedCount: skipped,
          recipientCount: sent + skipped,
          finishedAt: new Date(),
          lastError: null,
        },
      });
      this.logger.log(
        `Gửi tin #${b.id}: ${sent} gửi, ${skipped} bỏ qua (giới hạn tần suất)`,
      );
    } catch (err) {
      await this.prisma.shopBroadcast.update({
        where: { id: b.id },
        data: {
          status: 'FAILED',
          lastError: err instanceof Error ? err.message : String(err),
        },
      });
      throw err;
    }
  }
}
