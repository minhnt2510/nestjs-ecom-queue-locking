import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { registrationIssues, slotOf } from './campaign.core.js';
import { CampaignService } from './campaign.service.js';
import {
  ACTIVE_REG,
  RegisterInput,
  registrationInclude,
  shapeRegistration,
} from './campaign.types.js';

/** Shop xem chiến dịch đang mở, đăng ký SKU và rút đăng ký. */
@Injectable()
export class CampaignRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly core: CampaignService,
  ) {}

  /** Chiến dịch shop xem được: đã công bố, chưa kết thúc. */
  async openForSeller(sellerId: number) {
    const items = await this.prisma.campaign.findMany({
      where: { status: { in: ['UPCOMING', 'RUNNING'] } },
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
      slots: [slotOf(c)],
      registrationOpen: now <= c.registerEndAt,
      myRegistrations: Object.fromEntries(
        mine
          .filter((m) => m.campaignId === c.id)
          .map((m) => [m.status, m._count._all]),
      ),
    }));
  }

  async myRegistrations(sellerId: number, campaignId?: number) {
    const rows = await this.prisma.campaignRegistration.findMany({
      where: { sellerId, ...(campaignId ? { campaignId } : {}) },
      include: {
        ...registrationInclude,
        campaign: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            startAt: true,
            endAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(shapeRegistration);
  }

  /** Shop đăng ký một SKU vào một khung giờ. Đăng ký cũ đã bị từ chối/rút được gửi lại trên cùng dòng. */
  async register(campaignId: number, dto: RegisterInput, sellerId: number) {
    const campaign = await this.core.findOne(campaignId);
    const slot = slotOf(campaign);
    if (dto.slotId != null && dto.slotId !== slot.id)
      throw new BadRequestException('Khung giờ không thuộc chiến dịch.');
    const sku = await this.core.skuFacts(dto.skuId);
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
        campaign: this.core.rules(campaign, now),
        slot,
        sku: sku.facts,
        input: dto,
        activeSkuCount: activeSkus.length,
        now,
      });
      if (issues.length) throw new BadRequestException(issues.join(' '));

      const data = {
        campaignId,
        sellerId,
        skuId: dto.skuId,
        campaignPrice: dto.campaignPrice,
        quota: dto.quota,
        status: 'PENDING' as const,
        promotionId: null,
      };
      const existing = await tx.campaignRegistration.findUnique({
        where: { campaignId_skuId: { campaignId, skuId: dto.skuId } },
      });
      if (existing) {
        if (existing.status === 'PENDING' || existing.status === 'APPROVED') {
          throw new ConflictException(
            'SKU này đã được đăng ký vào chiến dịch.',
          );
        }
        const reused = await tx.campaignRegistration.updateMany({
          where: { id: existing.id, status: existing.status },
          data,
        });
        if (reused.count !== 1)
          throw new ConflictException(
            'Đăng ký vừa thay đổi, vui lòng thử lại.',
          );
        return shapeRegistration(
          await tx.campaignRegistration.findUniqueOrThrow({
            where: { id: existing.id },
            include: registrationInclude,
          }),
        );
      }
      return shapeRegistration(
        await tx.campaignRegistration.create({
          data,
          include: registrationInclude,
        }),
      );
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
    return this.core.registration(registrationId);
  }
}
