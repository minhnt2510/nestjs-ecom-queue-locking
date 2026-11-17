import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { approvalIssues, statusAt } from './campaign.core.js';
import { CampaignService } from './campaign.service.js';

type Tx = Prisma.TransactionClient;

/** Sàn duyệt đăng ký tham gia chiến dịch và gắn SKU vào khuyến mãi của khung giờ. */
@Injectable()
export class CampaignReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly core: CampaignService,
  ) {}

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
      await this.core.notifyShop(
        reg.sellerId,
        'Đăng ký chiến dịch bị từ chối',
        `SKU #${reg.skuId} trong "${reg.campaign.name}": ${note.trim()}`,
        reg.campaignId,
      );
      return this.core.registration(reg.id);
    }

    const sku = await this.core.skuFacts(reg.skuId);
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
    await this.core.notifyShop(
      reg.sellerId,
      'Đăng ký chiến dịch đã được duyệt',
      `SKU #${reg.skuId} tham gia "${reg.campaign.name}" với giá ${reg.campaignPrice.toLocaleString('vi-VN')}đ, ${reg.quota} suất.`,
      reg.campaignId,
    );
    return this.core.registration(reg.id);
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
}
