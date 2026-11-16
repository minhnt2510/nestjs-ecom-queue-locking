import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type {
  CampaignRegistrationStatus,
  Prisma,
} from '../../../../generated/prisma/client.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  approvalIssues,
  registrationIssues,
  statusAt,
  validateSchedule,
  type CampaignRules,
  type SkuFacts,
} from './campaign.core.js';

type Tx = Prisma.TransactionClient;

export interface CampaignSlotInput {
  label?: string | null;
  startAt: Date;
  endAt: Date;
}

type DateLike = Date | string;
type Loose<T> = {
  [K in keyof T]: T[K] extends Date
    ? DateLike
    : T[K] extends CampaignSlotInput[] | undefined
      ? | Array<{ label?: string | null; startAt: DateLike; endAt: DateLike }>
        | undefined
      : T[K];
};

const DATE_KEYS = [
  'registerStartAt',
  'registerEndAt',
  'startAt',
  'endAt',
] as const;

/** DTO gửi ngày giờ dạng chuỗi ISO; đổi về Date trước khi xử lý. */
function toDates<T extends Partial<Loose<CampaignInput>>>(
  dto: T,
): Partial<CampaignInput> {
  const out: Record<string, unknown> = { ...dto };
  for (const k of DATE_KEYS)
    if (dto[k] !== undefined) out[k] = new Date(dto[k] as DateLike);
  if (dto.slots)
    out.slots = dto.slots.map((s) => ({
      label: s.label ?? null,
      startAt: new Date(s.startAt),
      endAt: new Date(s.endAt),
    }));
  return out as Partial<CampaignInput>;
}

export interface CampaignInput {
  slug: string;
  name: string;
  description?: string | null;
  bannerUrl?: string | null;
  registerStartAt: Date;
  registerEndAt: Date;
  startAt: Date;
  endAt: Date;
  minDiscountPercent?: number;
  maxPrice?: number | null;
  categoryIds?: number[];
  maxSkusPerShop?: number;
  maxQuotaPerSku?: number;
  perUserLimit?: number;
  /** Rỗng/không gửi = một khung giờ bằng cả chiến dịch */
  slots?: CampaignSlotInput[];
}

export interface CampaignFilter {
  status?: 'DRAFT' | 'UPCOMING' | 'RUNNING' | 'ENDED' | 'CANCELLED';
  slug?: string;
  page?: number;
  limit?: number;
}

export interface RegisterInput {
  slotId: number;
  skuId: number;
  campaignPrice: number;
  quota: number;
}

const ACTIVE_REG: CampaignRegistrationStatus[] = ['PENDING', 'APPROVED'];

const campaignInclude = {
  slots: { orderBy: { startAt: 'asc' as const } },
  _count: {
    select: { registrations: { where: { status: { in: ACTIVE_REG } } } },
  },
} satisfies Prisma.CampaignInclude;

const registrationInclude = {
  slot: { select: { id: true, label: true, startAt: true, endAt: true } },
  sku: {
    select: {
      id: true,
      value: true,
      price: true,
      stock: true,
      images: true,
      product: {
        select: {
          id: true,
          translations: {
            select: { name: true },
            take: 1,
            orderBy: { languageId: 'asc' as const },
          },
        },
      },
    },
  },
} satisfies Prisma.CampaignRegistrationInclude;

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
export class CampaignService implements OnModuleInit {
  private readonly logger = new Logger(CampaignService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    // GĐ6.4: đổi trạng thái theo giờ. Giá bật/tắt đúng giờ không phụ thuộc job (promotion có startAt/endAt).
    this.jobs.registerRecurring('campaign:tick', 60_000, async () => {
      await this.tick();
    });
  }

  // ===================== Admin (A5) =====================

  async create(input: Loose<CampaignInput>, adminId: number) {
    const dto = toDates(input) as CampaignInput;
    const slots = this.slotsOf(dto);
    this.assertSchedule(dto, slots);
    return this.prisma.campaign.create({
      data: {
        ...this.campaignData(dto),
        createdById: adminId,
        slots: {
          create: slots.map((s) => ({
            label: s.label ?? null,
            startAt: s.startAt,
            endAt: s.endAt,
          })),
        },
      },
      include: campaignInclude,
    });
  }

  /**
   * Sửa chiến dịch. DRAFT/UPCOMING chưa có đăng ký được duyệt: sửa được tất cả; có đăng ký rồi thì không đổi
   * khung giờ. Đang chạy/đã kết thúc/đã hủy: chỉ sửa tên, mô tả, banner.
   */
  async update(id: number, input: Partial<Loose<CampaignInput>>) {
    const dto = toDates(input);
    const current = await this.findOne(id);
    const textOnly = {
      name: dto.name,
      description: dto.description,
      bannerUrl: dto.bannerUrl,
    };
    if (current.status !== 'DRAFT' && current.status !== 'UPCOMING') {
      const extra = Object.keys(dto).filter(
        (k) => !['name', 'description', 'bannerUrl'].includes(k),
      );
      if (extra.length)
        throw new BadRequestException(
          'Chiến dịch đã chạy/kết thúc chỉ sửa được tên, mô tả, banner.',
        );
      return this.prisma.campaign.update({
        where: { id },
        data: textOnly,
        include: campaignInclude,
      });
    }
    const approved = await this.prisma.campaignRegistration.count({
      where: { campaignId: id, status: 'APPROVED' },
    });
    const merged: CampaignInput = {
      slug: dto.slug ?? current.slug,
      name: dto.name ?? current.name,
      description:
        dto.description === undefined ? current.description : dto.description,
      bannerUrl:
        dto.bannerUrl === undefined ? current.bannerUrl : dto.bannerUrl,
      registerStartAt: dto.registerStartAt ?? current.registerStartAt,
      registerEndAt: dto.registerEndAt ?? current.registerEndAt,
      startAt: dto.startAt ?? current.startAt,
      endAt: dto.endAt ?? current.endAt,
      minDiscountPercent: dto.minDiscountPercent ?? current.minDiscountPercent,
      maxPrice: dto.maxPrice === undefined ? current.maxPrice : dto.maxPrice,
      categoryIds: dto.categoryIds ?? current.categoryIds,
      maxSkusPerShop: dto.maxSkusPerShop ?? current.maxSkusPerShop,
      maxQuotaPerSku: dto.maxQuotaPerSku ?? current.maxQuotaPerSku,
      perUserLimit: dto.perUserLimit ?? current.perUserLimit,
    };
    const timeChanged =
      !!dto.slots ||
      merged.startAt.getTime() !== current.startAt.getTime() ||
      merged.endAt.getTime() !== current.endAt.getTime();
    const anyRegs = await this.prisma.campaignRegistration.count({
      where: { campaignId: id },
    });
    if (timeChanged && (approved > 0 || anyRegs > 0)) {
      throw new BadRequestException(
        'Chiến dịch đã có shop đăng ký, không đổi được thời gian chạy/khung giờ.',
      );
    }
    const slots = dto.slots
      ? this.slotsOf({ ...merged, slots: dto.slots })
      : timeChanged && current.slots.length === 1
        ? this.slotsOf(merged)
        : current.slots;
    this.assertSchedule(merged, slots);
    return this.prisma.$transaction(async (tx) => {
      if (dto.slots || (timeChanged && current.slots.length === 1)) {
        await tx.campaignSlot.deleteMany({ where: { campaignId: id } });
        await tx.campaignSlot.createMany({
          data: slots.map((s) => ({
            campaignId: id,
            label: s.label ?? null,
            startAt: s.startAt,
            endAt: s.endAt,
          })),
        });
      }
      return tx.campaign.update({
        where: { id },
        data: this.campaignData(merged),
        include: campaignInclude,
      });
    });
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
        data: { status: 'CANCELLED', cancelReason: reason },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Chiến dịch vừa được cập nhật, vui lòng tải lại.',
        );
      await tx.promotion.updateMany({
        where: { campaignSlot: { campaignId: id } },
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
          reviewNote: `Chiến dịch bị hủy: ${reason}`,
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
    return { items, total, page, limit };
  }

  async findOne(id: number) {
    const c = await this.prisma.campaign.findUnique({
      where: { id },
      include: campaignInclude,
    });
    if (!c) throw new NotFoundException('Không tìm thấy chiến dịch.');
    return c;
  }

  listRegistrations(campaignId: number, status?: CampaignRegistrationStatus) {
    return this.prisma.campaignRegistration.findMany({
      where: { campaignId, ...(status ? { status } : {}) },
      include: registrationInclude,
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /** Duyệt/từ chối một đăng ký. Duyệt thì kiểm lại giá/tồn hiện tại rồi đưa SKU vào flash sale của khung giờ. */
  async review(
    registrationId: number,
    decision: 'APPROVE' | 'REJECT',
    adminId: number,
    note?: string | null,
  ) {
    const reg = await this.prisma.campaignRegistration.findUnique({
      where: { id: registrationId },
      include: { campaign: true, slot: true },
    });
    if (!reg) throw new NotFoundException('Không tìm thấy đăng ký.');
    if (reg.status !== 'PENDING')
      throw new BadRequestException('Đăng ký này đã được xử lý.');
    const now = new Date();

    if (decision === 'REJECT') {
      if (!note?.trim())
        throw new BadRequestException('Vui lòng nhập lý do từ chối.');
      const set = await this.prisma.campaignRegistration.updateMany({
        where: { id: reg.id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewNote: note.trim(),
          reviewedById: adminId,
          reviewedAt: now,
        },
      });
      if (set.count !== 1)
        throw new ConflictException('Đăng ký vừa được xử lý bởi người khác.');
      await this.notifyShop(
        reg.sellerId,
        'Đăng ký chiến dịch bị từ chối',
        `SKU #${reg.skuId} trong "${reg.campaign.name}": ${note.trim()}`,
        reg.campaignId,
      );
      return this.registration(reg.id);
    }

    const sku = await this.skuFacts(reg.skuId);
    const issues = approvalIssues({
      campaignStatus: statusAt(reg.campaign, now),
      slot: reg.slot,
      sku: sku.facts,
      input: { campaignPrice: reg.campaignPrice, quota: reg.quota },
      now,
    });
    if (issues.length) throw new BadRequestException(issues.join(' '));

    await this.prisma.$transaction(async (tx) => {
      const set = await tx.campaignRegistration.updateMany({
        where: { id: reg.id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          reviewNote: note?.trim() || null,
          reviewedById: adminId,
          reviewedAt: now,
        },
      });
      if (set.count !== 1)
        throw new ConflictException('Đăng ký vừa được xử lý bởi người khác.');
      const promotionId = await this.slotPromotion(
        tx,
        reg.slot,
        reg.campaign,
        reg.sellerId,
      );
      await tx.flashSaleItem.create({
        data: {
          promotionId,
          skuId: reg.skuId,
          salePrice: reg.campaignPrice,
          quota: reg.quota,
          perUserLimit: reg.campaign.perUserLimit,
        },
      });
      await tx.$executeRaw`
        UPDATE "Promotion" SET "productIds" = array_append("productIds", ${reg.productId}::int)
         WHERE "id" = ${promotionId} AND NOT (${reg.productId}::int = ANY("productIds"))`;
      await tx.campaignRegistration.update({
        where: { id: reg.id },
        data: { promotionId },
      });
    });
    await this.notifyShop(
      reg.sellerId,
      'Đăng ký chiến dịch đã được duyệt',
      `SKU #${reg.skuId} tham gia "${reg.campaign.name}" với giá ${reg.campaignPrice.toLocaleString('vi-VN')}đ, ${reg.quota} suất.`,
      reg.campaignId,
    );
    return this.registration(reg.id);
  }

  // ===================== Seller (GĐ6.3) =====================

  /** Chiến dịch shop xem được: đã công bố, chưa kết thúc. */
  async openForSeller(sellerId: number) {
    const items = await this.prisma.campaign.findMany({
      where: { status: { in: ['UPCOMING', 'RUNNING'] } },
      include: { slots: { orderBy: { startAt: 'asc' } } },
      orderBy: { startAt: 'asc' },
    });
    const mine = await this.prisma.campaignRegistration.groupBy({
      by: ['campaignId', 'status'],
      where: { sellerId, campaignId: { in: items.map((c) => c.id) } },
      _count: { _all: true },
    });
    const now = new Date();
    return items.map((c) => ({
      ...c,
      registrationOpen: now >= c.registerStartAt && now <= c.registerEndAt,
      myRegistrations: Object.fromEntries(
        mine
          .filter((m) => m.campaignId === c.id)
          .map((m) => [m.status, m._count._all]),
      ),
    }));
  }

  myRegistrations(sellerId: number, campaignId?: number) {
    return this.prisma.campaignRegistration.findMany({
      where: { sellerId, ...(campaignId ? { campaignId } : {}) },
      include: {
        ...registrationInclude,
        campaign: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Shop đăng ký một SKU vào một khung giờ. Đăng ký cũ đã bị từ chối/rút được gửi lại trên cùng dòng. */
  async register(campaignId: number, dto: RegisterInput, sellerId: number) {
    const campaign = await this.findOne(campaignId);
    const slot = campaign.slots.find((s) => s.id === dto.slotId);
    if (!slot)
      throw new BadRequestException('Khung giờ không thuộc chiến dịch.');
    const sku = await this.skuFacts(dto.skuId);
    if (sku.sellerId !== sellerId)
      throw new BadRequestException('SKU không thuộc shop.');
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // Khóa theo shop + chiến dịch để đếm giới hạn SKU không bị đua khi gửi nhiều đăng ký cùng lúc.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${6_000_000_000 + campaignId * 1_000_000 + sellerId}::bigint)::text AS locked`;
      const activeSkus = await tx.campaignRegistration.findMany({
        where: {
          campaignId,
          sellerId,
          status: { in: ACTIVE_REG },
          skuId: { not: dto.skuId },
        },
        select: { skuId: true },
        distinct: ['skuId'],
      });
      const issues = registrationIssues({
        campaign: this.rules(campaign, now),
        slot,
        sku: sku.facts,
        input: dto,
        activeSkuCount: activeSkus.length,
        now,
      });
      if (issues.length) throw new BadRequestException(issues.join(' '));

      const data = {
        campaignId,
        slotId: slot.id,
        sellerId,
        productId: sku.productId,
        skuId: dto.skuId,
        campaignPrice: dto.campaignPrice,
        quota: dto.quota,
        originalPrice: sku.facts.price,
        status: 'PENDING' as const,
        reviewNote: null,
        reviewedById: null,
        reviewedAt: null,
        promotionId: null,
      };
      const existing = await tx.campaignRegistration.findUnique({
        where: { slotId_skuId: { slotId: slot.id, skuId: dto.skuId } },
      });
      if (existing) {
        if (existing.status === 'PENDING' || existing.status === 'APPROVED') {
          throw new ConflictException('SKU này đã được đăng ký vào khung giờ.');
        }
        const reused = await tx.campaignRegistration.updateMany({
          where: { id: existing.id, status: existing.status },
          data,
        });
        if (reused.count !== 1)
          throw new ConflictException(
            'Đăng ký vừa thay đổi, vui lòng thử lại.',
          );
        return tx.campaignRegistration.findUniqueOrThrow({
          where: { id: existing.id },
          include: registrationInclude,
        });
      }
      return tx.campaignRegistration.create({
        data,
        include: registrationInclude,
      });
    });
  }

  /** Shop rút đăng ký khi chưa được duyệt. */
  async withdraw(registrationId: number, sellerId: number) {
    const set = await this.prisma.campaignRegistration.updateMany({
      where: { id: registrationId, sellerId, status: 'PENDING' },
      data: { status: 'WITHDRAWN' },
    });
    if (set.count !== 1)
      throw new BadRequestException(
        'Chỉ rút được đăng ký của shop đang chờ duyệt.',
      );
    return this.registration(registrationId);
  }

  // ===================== Người mua (GĐ6.5) =====================

  /** Chiến dịch đang chạy (hoặc sắp chạy gần nhất) của trang `/events/<slug>`, kèm SKU đã duyệt. */
  async publicBySlug(slug: string) {
    const now = new Date();
    const campaign =
      (await this.prisma.campaign.findFirst({
        where: { slug, status: 'RUNNING', endAt: { gte: now } },
        include: { slots: { orderBy: { startAt: 'asc' } } },
        orderBy: { startAt: 'asc' },
      })) ??
      (await this.prisma.campaign.findFirst({
        where: { slug, status: 'UPCOMING' },
        include: { slots: { orderBy: { startAt: 'asc' } } },
        orderBy: { startAt: 'asc' },
      }));
    if (!campaign) return null;
    const regs = await this.prisma.campaignRegistration.findMany({
      where: { campaignId: campaign.id, status: 'APPROVED' },
      include: {
        slot: { select: { id: true, label: true, startAt: true, endAt: true } },
        sku: {
          select: {
            id: true,
            value: true,
            price: true,
            images: true,
            product: {
              select: {
                id: true,
                isPublic: true,
                deletedAt: true,
                translations: {
                  select: { name: true },
                  take: 1,
                  orderBy: { languageId: 'asc' },
                },
              },
            },
          },
        },
      },
      orderBy: { campaignPrice: 'asc' },
      take: 200,
    });
    const flash = await this.prisma.flashSaleItem.findMany({
      where: {
        promotionId: { in: regs.map((r) => r.promotionId ?? 0) },
        skuId: { in: regs.map((r) => r.skuId) },
      },
      select: { promotionId: true, skuId: true, sold: true, quota: true },
    });
    const soldOf = new Map(
      flash.map((f) => [`${f.promotionId}:${f.skuId}`, f]),
    );
    return {
      id: campaign.id,
      slug: campaign.slug,
      name: campaign.name,
      description: campaign.description,
      bannerUrl: campaign.bannerUrl,
      status: statusAt(campaign, now),
      startAt: campaign.startAt,
      endAt: campaign.endAt,
      slots: campaign.slots.map((s) => ({
        id: s.id,
        label: s.label,
        startAt: s.startAt,
        endAt: s.endAt,
        live: now >= s.startAt && now <= s.endAt,
      })),
      items: regs
        .filter((r) => r.sku.product.isPublic && !r.sku.product.deletedAt)
        .map((r) => {
          const f = soldOf.get(`${r.promotionId}:${r.skuId}`);
          const images = Array.isArray(r.sku.images)
            ? (r.sku.images as string[])
            : [];
          return {
            slotId: r.slotId,
            productId: r.productId,
            skuId: r.skuId,
            productName:
              r.sku.product.translations[0]?.name ?? `Sản phẩm #${r.productId}`,
            skuValue: r.sku.value,
            image: images[0] ?? null,
            price: Math.round(r.sku.price),
            campaignPrice: r.campaignPrice,
            quota: f?.quota ?? r.quota,
            sold: f?.sold ?? 0,
          };
        }),
    };
  }

  // ===================== Job (GĐ6.4) =====================

  /** Đổi UPCOMING → RUNNING → ENDED theo giờ; đăng ký chờ duyệt mà khung giờ đã qua thì đóng. */
  async tick(now = new Date()) {
    const started = await this.prisma.campaign.updateMany({
      where: { status: 'UPCOMING', startAt: { lte: now }, endAt: { gte: now } },
      data: { status: 'RUNNING' },
    });
    const ended = await this.prisma.campaign.updateMany({
      where: { status: { in: ['UPCOMING', 'RUNNING'] }, endAt: { lt: now } },
      data: { status: 'ENDED' },
    });
    const expired = await this.prisma.campaignRegistration.updateMany({
      where: { status: 'PENDING', slot: { endAt: { lt: now } } },
      data: {
        status: 'REJECTED',
        reviewNote: 'Khung giờ đã kết thúc trước khi được duyệt.',
      },
    });
    if (started.count || ended.count || expired.count) {
      this.logger.log(
        `Chiến dịch: ${started.count} bắt đầu, ${ended.count} kết thúc, ${expired.count} đăng ký hết hạn duyệt`,
      );
    }
    return {
      started: started.count,
      ended: ended.count,
      expired: expired.count,
    };
  }

  // ===================== nội bộ =====================

  private slotsOf(
    dto: Pick<CampaignInput, 'startAt' | 'endAt' | 'slots'>,
  ): CampaignSlotInput[] {
    return dto.slots?.length
      ? dto.slots
      : [{ label: null, startAt: dto.startAt, endAt: dto.endAt }];
  }

  private assertSchedule(
    dto: Pick<
      CampaignInput,
      'registerStartAt' | 'registerEndAt' | 'startAt' | 'endAt'
    >,
    slots: CampaignSlotInput[],
  ) {
    const issues = validateSchedule(dto, slots);
    if (issues.length) throw new BadRequestException(issues.join(' '));
  }

  private campaignData(dto: CampaignInput) {
    return {
      slug: dto.slug.trim().toLowerCase(),
      name: dto.name.trim(),
      description: dto.description ?? null,
      bannerUrl: dto.bannerUrl ?? null,
      registerStartAt: dto.registerStartAt,
      registerEndAt: dto.registerEndAt,
      startAt: dto.startAt,
      endAt: dto.endAt,
      minDiscountPercent: dto.minDiscountPercent ?? 0,
      maxPrice: dto.maxPrice ?? null,
      categoryIds: dto.categoryIds ?? [],
      maxSkusPerShop: dto.maxSkusPerShop ?? 20,
      maxQuotaPerSku: dto.maxQuotaPerSku ?? 100,
      perUserLimit: dto.perUserLimit ?? 3,
    };
  }

  private rules(
    c: CampaignRules & { status: CampaignRules['status'] },
    now: Date,
  ): CampaignRules {
    return { ...c, status: statusAt(c, now) };
  }

  private async skuFacts(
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
            createdById: true,
            isPublic: true,
            isDraft: true,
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
      sellerId: p.createdById,
      productId: p.id,
      facts: {
        price: Math.round(sku.price),
        stock: sku.stock,
        categoryIds: p.categoryIds,
        sellable:
          p.isPublic &&
          !p.isDraft &&
          !p.deletedAt &&
          p.moderationStatus === 'APPROVED',
      },
    };
  }

  /** Promotion FLASH_SALE của shop cho khung giờ (tạo nếu chưa có). Khóa dòng khung giờ để không tạo trùng. */
  private async slotPromotion(
    tx: Tx,
    slot: { id: number; label: string | null; startAt: Date; endAt: Date },
    campaign: { name: string },
    sellerId: number,
  ) {
    await tx.$queryRaw`SELECT "id" FROM "CampaignSlot" WHERE "id" = ${slot.id} FOR UPDATE`;
    const existing = await tx.promotion.findFirst({
      where: {
        campaignSlotId: slot.id,
        createdById: sellerId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (existing) return existing.id;
    const created = await tx.promotion.create({
      data: {
        name: `[Sàn] ${campaign.name}${slot.label ? ` · ${slot.label}` : ''}`,
        type: 'FLASH_SALE',
        startAt: slot.startAt,
        endAt: slot.endAt,
        isActive: true,
        createdById: sellerId,
        campaignSlotId: slot.id,
      },
      select: { id: true },
    });
    return created.id;
  }

  private registration(id: number) {
    return this.prisma.campaignRegistration.findUniqueOrThrow({
      where: { id },
      include: registrationInclude,
    });
  }

  private async notifyShop(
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
