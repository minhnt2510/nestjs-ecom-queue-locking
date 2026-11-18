import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  CampaignRegistrationStatus,
  Prisma,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  slotOf,
  statusAt,
  validateSchedule,
  type CampaignRules,
  type SkuFacts,
} from './campaign.core.js';
import {
  ACTIVE_REG,
  CampaignFilter,
  CampaignInput,
  registrationInclude,
  shapeRegistration,
} from './campaign.types.js';

type DateLike = Date | string;
type Loose<T> = {
  [K in keyof T]: T[K] extends Date ? DateLike : T[K];
};

const DATE_KEYS = ['registerEndAt', 'startAt', 'endAt'] as const;

/** DTO gửi ngày giờ dạng chuỗi ISO; đổi về Date trước khi xử lý. */
function toDates<T extends Partial<Loose<CampaignInput>>>(
  dto: T,
): Partial<CampaignInput> {
  const out: Record<string, unknown> = { ...dto };
  for (const k of DATE_KEYS)
    if (dto[k] !== undefined) out[k] = new Date(dto[k]);
  return out;
}

const campaignInclude = {
  _count: {
    select: { registrations: { where: { status: { in: ACTIVE_REG } } } },
  },
} satisfies Prisma.CampaignInclude;

/** Chiến dịch trả ra API kèm danh sách khung giờ (chỉ một khung = cả chiến dịch). */
function withSlots<C extends { id: number; startAt: Date; endAt: Date }>(c: C) {
  return { ...c, slots: [slotOf(c)] };
}

/**
 * Chiến dịch sàn (GĐ6). Service dùng chung:
 * - Admin (Codex, A5) gọi `create/update/publish/cancel/list/findOne/listRegistrations/review`.
 * - Seller đăng ký SKU (`openForSeller/register/withdraw/myRegistrations`).
 * - Người mua xem chiến dịch đang chạy theo trang `/events/<slug>` (`publicBySlug`).
 *
 * Giá chiến dịch đi qua PricingService: duyệt một đăng ký sinh FlashSaleItem trong Promotion FLASH_SALE
 * của shop gắn `campaignSlotId` (khung giờ = startAt/endAt của promotion), nên giỏ hàng, COD/VNPAY,
 * giữ suất có điều kiện, trả suất khi hủy đều dùng lại luồng flash sale GĐ2. Đơn đã đặt giữ giá snapshot.
 */
@Injectable()
export class CampaignService {
  private readonly logger = new Logger(CampaignService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  // ===================== Admin (A5) =====================

  async create(input: Loose<CampaignInput>, _adminId: number) {
    const dto = toDates(input) as CampaignInput;
    this.assertSchedule(dto);
    return withSlots(
      await this.prisma.campaign.create({
        data: this.campaignData(dto),
        include: campaignInclude,
      }),
    );
  }

  /**
   * Sửa chiến dịch. DRAFT/UPCOMING chưa có đăng ký: sửa được tất cả; có đăng ký rồi thì không đổi
   * thời gian chạy. Đang chạy/đã kết thúc/đã hủy: chỉ sửa tên, banner.
   */
  async update(id: number, input: Partial<Loose<CampaignInput>>) {
    const dto = toDates(input);
    const current = await this.findOne(id);
    if (current.status !== 'DRAFT' && current.status !== 'UPCOMING') {
      const extra = Object.keys(dto).filter(
        (k) => !['name', 'bannerUrl'].includes(k),
      );
      if (extra.length)
        throw new BadRequestException(
          'Chiến dịch đã chạy/kết thúc chỉ sửa được tên, banner.',
        );
      return withSlots(
        await this.prisma.campaign.update({
          where: { id },
          data: { name: dto.name, bannerUrl: dto.bannerUrl },
          include: campaignInclude,
        }),
      );
    }
    const merged: CampaignInput = {
      slug: dto.slug ?? current.slug,
      name: dto.name ?? current.name,
      bannerUrl:
        dto.bannerUrl === undefined ? current.bannerUrl : dto.bannerUrl,
      registerEndAt: dto.registerEndAt ?? current.registerEndAt,
      startAt: dto.startAt ?? current.startAt,
      endAt: dto.endAt ?? current.endAt,
      minDiscountPercent: dto.minDiscountPercent ?? current.minDiscountPercent,
      perUserLimit: dto.perUserLimit ?? current.perUserLimit,
    };
    const timeChanged =
      merged.startAt.getTime() !== current.startAt.getTime() ||
      merged.endAt.getTime() !== current.endAt.getTime();
    const anyRegs = await this.prisma.campaignRegistration.count({
      where: { campaignId: id },
    });
    if (timeChanged && anyRegs > 0) {
      throw new BadRequestException(
        'Chiến dịch đã có shop đăng ký, không đổi được thời gian chạy.',
      );
    }
    this.assertSchedule(merged);
    return withSlots(
      await this.prisma.campaign.update({
        where: { id },
        data: this.campaignData(merged),
        include: campaignInclude,
      }),
    );
  }

  /** Công bố: DRAFT → UPCOMING (hoặc RUNNING nếu đã đến giờ). */
  async publish(id: number) {
    const c = await this.findOne(id);
    if (c.status !== 'DRAFT')
      throw new BadRequestException('Chỉ công bố được chiến dịch nháp.');
    if (c.endAt <= new Date())
      throw new BadRequestException('Chiến dịch đã qua thời gian chạy.');
    const status = statusAt({ ...c, status: 'UPCOMING' }, new Date());
    const set = await this.prisma.campaign.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Chiến dịch vừa được cập nhật, vui lòng tải lại.',
      );
    return this.findOne(id);
  }

  /**
   * Hủy chiến dịch: tắt mọi flash sale sinh từ chiến dịch, đóng đăng ký. Đơn đã đặt giữ nguyên giá đã chốt.
   */
  async cancel(id: number, reason: string) {
    const c = await this.findOne(id);
    if (c.status === 'ENDED' || c.status === 'CANCELLED')
      throw new BadRequestException('Chiến dịch đã kết thúc hoặc đã hủy.');
    const sellers = await this.prisma.$transaction(async (tx) => {
      const set = await tx.campaign.updateMany({
        where: { id, status: c.status },
        data: { status: 'CANCELLED' },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Chiến dịch vừa được cập nhật, vui lòng tải lại.',
        );
      await tx.promotion.updateMany({
        where: { campaignId: id },
        data: { isActive: false },
      });
      const regs = await tx.campaignRegistration.findMany({
        where: { campaignId: id, status: { in: ACTIVE_REG } },
        select: { sellerId: true },
      });
      await tx.campaignRegistration.updateMany({
        where: { campaignId: id, status: { in: ACTIVE_REG } },
        data: {
          status: 'CANCELLED',
        },
      });
      return [...new Set(regs.map((r) => r.sellerId))];
    });
    for (const shopId of sellers) {
      await this.notifyShop(
        shopId,
        'Chiến dịch đã bị hủy',
        `Chiến dịch "${c.name}" đã bị sàn hủy: ${reason}. Giá chiến dịch không còn áp dụng.`,
        id,
      );
    }
    return this.findOne(id);
  }

  async list(filter: CampaignFilter = {}) {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
    const where: Prisma.CampaignWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.slug ? { slug: filter.slug } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.campaign.findMany({
        where,
        include: campaignInclude,
        orderBy: [{ startAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.campaign.count({ where }),
    ]);
    return { items: items.map(withSlots), total, page, limit };
  }

  async findOne(id: number) {
    const c = await this.prisma.campaign.findUnique({
      where: { id },
      include: campaignInclude,
    });
    if (!c) throw new NotFoundException('Không tìm thấy chiến dịch.');
    return withSlots(c);
  }

  async listRegistrations(
    campaignId: number,
    status?: CampaignRegistrationStatus,
  ) {
    const rows = await this.prisma.campaignRegistration.findMany({
      where: { campaignId, ...(status ? { status } : {}) },
      include: registrationInclude,
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(shapeRegistration);
  }

  // ===================== Seller (GĐ6.3) =====================

  // ===================== Người mua (GĐ6.5) =====================

  // ===================== Job (GĐ6.4) =====================

  // ===================== nội bộ =====================

  private assertSchedule(
    dto: Pick<CampaignInput, 'registerEndAt' | 'startAt' | 'endAt'>,
  ) {
    const issues = validateSchedule(dto, [dto]);
    if (issues.length) throw new BadRequestException(issues.join(' '));
  }

  private campaignData(dto: CampaignInput) {
    return {
      slug: dto.slug.trim().toLowerCase(),
      name: dto.name.trim(),
      bannerUrl: dto.bannerUrl ?? null,
      registerEndAt: dto.registerEndAt,
      startAt: dto.startAt,
      endAt: dto.endAt,
      minDiscountPercent: dto.minDiscountPercent ?? 0,
      perUserLimit: dto.perUserLimit ?? 3,
    };
  }

  rules(
    c: CampaignRules & { status: CampaignRules['status'] },
    now: Date,
  ): CampaignRules {
    return { ...c, status: statusAt(c, now) };
  }

  async skuFacts(
    skuId: number,
  ): Promise<{ facts: SkuFacts; sellerId: number | null; productId: number }> {
    const sku = await this.prisma.sKU.findFirst({
      where: { id: skuId, deletedAt: null },
      select: {
        price: true,
        stock: true,
        product: {
          select: {
            id: true,
            sellerId: true,
            isPublic: true,
            moderationStatus: true,
            deletedAt: true,
            categoryIds: true,
          },
        },
      },
    });
    if (!sku) throw new NotFoundException('Không tìm thấy SKU.');
    const p = sku.product;
    return {
      sellerId: p.sellerId,
      productId: p.id,
      facts: {
        price: Math.round(sku.price),
        stock: sku.stock,
        categoryIds: p.categoryIds,
        sellable:
          p.isPublic && !p.deletedAt && p.moderationStatus === 'APPROVED',
      },
    };
  }

  async registration(id: number) {
    return shapeRegistration(
      await this.prisma.campaignRegistration.findUniqueOrThrow({
        where: { id },
        include: registrationInclude,
      }),
    );
  }

  async notifyShop(
    shopId: number,
    title: string,
    message: string,
    campaignId: number,
  ) {
    try {
      await this.notifications.notifyShop(shopId, {
        type: 'PROMOTION',
        title,
        message,
        referenceId: campaignId,
        referenceType: 'CAMPAIGN',
      });
    } catch (err) {
      this.logger.warn(
        `Không gửi được thông báo chiến dịch cho shop #${shopId}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
