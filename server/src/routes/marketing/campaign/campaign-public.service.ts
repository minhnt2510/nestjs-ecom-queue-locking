import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { statusAt } from './campaign.core.js';

/** Trang chiến dịch công khai và job chuyển trạng thái chiến dịch theo thời gian. */
@Injectable()
export class CampaignPublicService implements OnModuleInit {
  private readonly logger = new Logger(CampaignPublicService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
  ) {}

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

  onModuleInit() {
    // GĐ6.4: đổi trạng thái theo giờ. Giá bật/tắt đúng giờ không phụ thuộc job (promotion có startAt/endAt).
    this.jobs.registerRecurring('campaign:tick', 60_000, async () => {
      await this.tick();
    });
  }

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
}
