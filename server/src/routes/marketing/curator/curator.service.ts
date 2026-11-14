import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { ROLES } from '../../../shared/constants/role.constants.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type {
  AddShowcaseItemDto,
  RegisterCuratorDto,
  ReorderShowcaseDto,
  UpdateCuratorDto,
  UpdateShowcaseItemDto,
} from './dto/curator.dto.js';

/** Hoa hồng ước tính để hiển thị — chưa chi trả thật (hướng phát triển: ví curator). */
export const CURATOR_COMMISSION_RATE = 0.05;

/** Sản phẩm người mua nhìn thấy được */
const VISIBLE_PRODUCT = {
  deletedAt: null,
  isPublic: true,
  isDraft: false,
  moderationStatus: 'APPROVED',
} as const;

const PRODUCT_SELECT = {
  id: true,
  basePrice: true,
  createdById: true,
  translations: { select: { name: true }, take: 1 },
  skus: {
    select: { id: true, price: true, images: true, stock: true },
    where: { deletedAt: null },
    orderBy: { id: 'asc' },
  },
  createdBy: { select: { id: true, shopName: true, name: true } },
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof PRODUCT_SELECT }>;

function toProduct(p: ProductRow) {
  const prices = p.skus.map((s) => s.price);
  const image = p.skus.flatMap((s) => s.images)[0] ?? null;
  return {
    id: p.id,
    name: p.translations[0]?.name ?? `Sản phẩm #${p.id}`,
    price: prices.length ? Math.min(...prices) : p.basePrice,
    image,
    inStock: p.skus.some((s) => s.stock > 0),
    shopId: p.createdById,
    shopName: p.createdBy?.shopName ?? p.createdBy?.name ?? null,
  };
}

@Injectable()
export class CuratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  // ── Người dùng ──────────────────────────────────────────────────────────

  async register(user: AuthUser, dto: RegisterCuratorDto) {
    if (user.roleName === ROLES.ADMIN)
      throw new ForbiddenException('Tài khoản quản trị không đăng ký curator.');
    const existing = await this.prisma.curatorProfile.findUnique({
      where: { userId: user.sub },
    });
    if (existing && existing.status !== 'REJECTED') {
      throw new BadRequestException(
        existing.status === 'PENDING'
          ? 'Hồ sơ đang chờ duyệt.'
          : 'Bạn đã có hồ sơ curator.',
      );
    }
    const data = {
      displayName: dto.displayName,
      socialChannel: dto.socialChannel || null,
      niche: dto.niche || null,
      bio: dto.bio || null,
      status: 'PENDING' as const,
      rejectReason: null,
      reviewedAt: null,
      reviewedById: null,
    };
    await this.prisma.curatorProfile.upsert({
      where: { userId: user.sub },
      create: { userId: user.sub, ...data },
      update: data,
    });
    return this.getMine(user.sub);
  }

  /** Hồ sơ của tôi (null nếu chưa đăng ký) + tủ hàng + thống kê */
  async getMine(userId: number) {
    const profile = await this.prisma.curatorProfile.findUnique({
      where: { userId },
    });
    if (!profile) return { profile: null, items: [], stats: null };
    const [items, stats] = await Promise.all([
      this.listItems(profile.id, false),
      this.stats(profile.id, profile.clickCount),
    ]);
    return { profile, items, stats };
  }

  async updateMine(userId: number, dto: UpdateCuratorDto) {
    await this.requireProfile(userId);
    await this.prisma.curatorProfile.update({
      where: { userId },
      data: {
        ...(dto.displayName !== undefined
          ? { displayName: dto.displayName }
          : {}),
        ...(dto.socialChannel !== undefined
          ? { socialChannel: dto.socialChannel || null }
          : {}),
        ...(dto.niche !== undefined ? { niche: dto.niche || null } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio || null } : {}),
      },
    });
    return this.getMine(userId);
  }

  async addItem(userId: number, dto: AddShowcaseItemDto) {
    const profile = await this.requireApproved(userId);
    const count = await this.prisma.curatorShowcaseItem.count({
      where: { curatorId: profile.id },
    });
    if (count >= profile.maxShowcase)
      throw new BadRequestException(
        `Tủ hàng tối đa ${profile.maxShowcase} sản phẩm.`,
      );
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, ...VISIBLE_PRODUCT },
      select: { id: true },
    });
    if (!product)
      throw new BadRequestException(
        'Sản phẩm không tồn tại hoặc chưa được bán công khai.',
      );
    const last = await this.prisma.curatorShowcaseItem.aggregate({
      where: { curatorId: profile.id },
      _max: { sortOrder: true },
    });
    try {
      await this.prisma.curatorShowcaseItem.create({
        data: {
          curatorId: profile.id,
          productId: dto.productId,
          curatorNote: dto.curatorNote || null,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new BadRequestException('Sản phẩm đã có trong tủ hàng.');
      }
      throw e;
    }
    return this.listItems(profile.id, false);
  }

  async updateItem(
    userId: number,
    productId: number,
    dto: UpdateShowcaseItemDto,
  ) {
    const profile = await this.requireProfile(userId);
    const { count } = await this.prisma.curatorShowcaseItem.updateMany({
      where: { curatorId: profile.id, productId },
      data: { curatorNote: dto.curatorNote || null },
    });
    if (!count) throw new NotFoundException('Sản phẩm không có trong tủ hàng.');
    return this.listItems(profile.id, false);
  }

  async removeItem(userId: number, productId: number) {
    const profile = await this.requireProfile(userId);
    await this.prisma.curatorShowcaseItem.deleteMany({
      where: { curatorId: profile.id, productId },
    });
    return this.listItems(profile.id, false);
  }

  async reorder(userId: number, dto: ReorderShowcaseDto) {
    const profile = await this.requireProfile(userId);
    await this.prisma.$transaction(
      dto.productIds.map((productId, index) =>
        this.prisma.curatorShowcaseItem.updateMany({
          where: { curatorId: profile.id, productId },
          data: { sortOrder: index },
        }),
      ),
    );
    return this.listItems(profile.id, false);
  }

  // ── Công khai ───────────────────────────────────────────────────────────

  async listPublic() {
    const rows = await this.prisma.curatorProfile.findMany({
      where: { status: 'APPROVED' },
      orderBy: [{ clickCount: 'desc' }, { id: 'asc' }],
      take: 50,
      select: {
        id: true,
        displayName: true,
        niche: true,
        bio: true,
        socialChannel: true,
        tier: true,
        user: { select: { avatar: true } },
        _count: { select: { items: true } },
      },
    });
    return rows.map(({ user, _count, ...c }) => ({
      ...c,
      avatar: user.avatar,
      itemCount: _count.items,
    }));
  }

  async getPublic(id: number) {
    const c = await this.prisma.curatorProfile.findFirst({
      where: { id, status: 'APPROVED' },
      select: {
        id: true,
        displayName: true,
        niche: true,
        bio: true,
        socialChannel: true,
        tier: true,
        createdAt: true,
        user: { select: { avatar: true } },
      },
    });
    if (!c) throw new NotFoundException('Không tìm thấy curator.');
    const { user, ...rest } = c;
    return {
      ...rest,
      avatar: user.avatar,
      items: await this.listItems(id, true),
    };
  }

  /** Người mua mở tủ hàng / bấm sản phẩm trong tủ hàng */
  async click(id: number) {
    await this.prisma.curatorProfile.updateMany({
      where: { id, status: 'APPROVED' },
      data: { clickCount: { increment: 1 } },
    });
    return { ok: true };
  }

  // ── Admin ───────────────────────────────────────────────────────────────

  async adminList(status?: string) {
    const valid = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'];
    const rows = await this.prisma.curatorProfile.findMany({
      where:
        status && valid.includes(status) ? { status: status as 'PENDING' } : {},
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
      include: {
        user: { select: { id: true, name: true, email: true, avatar: true } },
        _count: { select: { items: true } },
      },
    });
    const stats = await this.statsMany(rows.map((r) => r.id));
    return rows.map(({ _count, ...r }) => ({
      ...r,
      itemCount: _count.items,
      orders: stats.get(r.id)?.orders ?? 0,
      gmv: stats.get(r.id)?.gmv ?? 0,
    }));
  }

  async approve(id: number, admin: AuthUser) {
    const c = await this.setStatus(id, 'APPROVED', admin, null);
    await this.notificationService.notify({
      userId: c.userId,
      type: 'SYSTEM',
      title: '🎉 Hồ sơ curator đã được duyệt',
      message: 'Bạn có thể bắt đầu thêm sản phẩm vào tủ hàng của mình.',
      referenceId: c.id,
      referenceType: 'CURATOR',
    });
    return c;
  }

  async reject(id: number, admin: AuthUser, reason: string) {
    const c = await this.setStatus(id, 'REJECTED', admin, reason);
    await this.notificationService.notify({
      userId: c.userId,
      type: 'SYSTEM',
      title: 'Hồ sơ curator chưa được duyệt',
      message: `Lý do: ${reason}. Bạn có thể chỉnh sửa và gửi lại.`,
      referenceId: c.id,
      referenceType: 'CURATOR',
    });
    return c;
  }

  async suspend(id: number, admin: AuthUser, reason: string) {
    return this.setStatus(id, 'SUSPENDED', admin, reason);
  }

  // ── Nội bộ ──────────────────────────────────────────────────────────────

  private async setStatus(
    id: number,
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    admin: AuthUser,
    reason: string | null,
  ) {
    const c = await this.prisma.curatorProfile.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Không tìm thấy hồ sơ curator.');
    return this.prisma.curatorProfile.update({
      where: { id },
      data: {
        status,
        rejectReason: reason,
        reviewedById: admin.sub,
        reviewedAt: new Date(),
      },
    });
  }

  private async requireProfile(userId: number) {
    const p = await this.prisma.curatorProfile.findUnique({
      where: { userId },
    });
    if (!p) throw new NotFoundException('Bạn chưa đăng ký curator.');
    return p;
  }

  private async requireApproved(userId: number) {
    const p = await this.requireProfile(userId);
    if (p.status !== 'APPROVED')
      throw new ForbiddenException('Hồ sơ curator chưa được duyệt.');
    return p;
  }

  /** Tủ hàng; onlyVisible = ẩn sản phẩm đã gỡ/ẩn khỏi sàn (trang công khai) */
  private async listItems(curatorId: number, onlyVisible: boolean) {
    const items = await this.prisma.curatorShowcaseItem.findMany({
      where: {
        curatorId,
        ...(onlyVisible ? { product: VISIBLE_PRODUCT } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        product: {
          select: {
            ...PRODUCT_SELECT,
            deletedAt: true,
            isPublic: true,
            isDraft: true,
            moderationStatus: true,
          },
        },
      },
    });
    return items.map((i) => {
      const { deletedAt, isPublic, isDraft, moderationStatus, ...p } =
        i.product;
      return {
        id: i.id,
        productId: i.productId,
        curatorNote: i.curatorNote,
        sortOrder: i.sortOrder,
        visible:
          !deletedAt && isPublic && !isDraft && moderationStatus === 'APPROVED',
        product: toProduct(p),
      };
    });
  }

  /** Đơn do curator mang lại (không tính đơn huỷ) */
  private async stats(curatorId: number, clicks: number) {
    const agg = await this.prisma.order.aggregate({
      where: {
        refCuratorId: curatorId,
        deletedAt: null,
        status: { not: 'CANCELLED' },
      },
      _count: { _all: true },
      _sum: { totalAmount: true },
    });
    const orders = agg._count._all;
    const gmv = agg._sum.totalAmount ?? 0;
    return {
      clicks,
      orders,
      gmv,
      conversionRate:
        clicks > 0 ? Math.round((orders / clicks) * 10000) / 100 : null,
      commissionRate: CURATOR_COMMISSION_RATE,
      estimatedCommission: Math.round(gmv * CURATOR_COMMISSION_RATE),
    };
  }

  private async statsMany(ids: number[]) {
    if (!ids.length) return new Map<number, { orders: number; gmv: number }>();
    const rows = await this.prisma.order.groupBy({
      by: ['refCuratorId'],
      where: {
        refCuratorId: { in: ids },
        deletedAt: null,
        status: { not: 'CANCELLED' },
      },
      _count: { _all: true },
      _sum: { totalAmount: true },
    });
    return new Map(
      rows.map((r) => [
        r.refCuratorId!,
        { orders: r._count._all, gmv: r._sum.totalAmount ?? 0 },
      ]),
    );
  }
}
