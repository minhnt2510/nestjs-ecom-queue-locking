import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  ReturnDisposition,
  ReturnStatus,
} from '../../../../generated/prisma/client.js';
import { InventoryService } from '../../../shared/inventory/inventory.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { canMove, canShopDispute, isNoGoodsReason } from './returns.core.js';
import { ReturnRefundService } from './return-refund.service.js';
import { ReturnsSupportService } from './returns-support.service.js';
import { returnInclude } from './returns.types.js';

/** Trả hàng phía shop: xem, duyệt, từ chối, khiếu nại, nhận hàng hoàn. */
@Injectable()
export class ShopReturnsService {
  private readonly logger = new Logger(ShopReturnsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly notifications: NotificationService,
    private readonly refunds: ReturnRefundService,
    private readonly support: ReturnsSupportService,
  ) {}

  listForShop(shopId: number, status?: ReturnStatus) {
    return this.prisma.returnRequest.findMany({
      where: { shopId, ...(status ? { status } : {}) },
      include: returnInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async detailForShop(id: number, shopId: number) {
    await this.support.mustGet(id, { shopId });
    return this.support.withDetail(id);
  }

  /**
   * Shop chủ động nhắn người mua về yêu cầu trả hàng. Trước đây chỉ người mua mở được hội thoại;
   * mỗi cặp người mua – shop có một hội thoại duy nhất nên dùng lại nếu đã có.
   */
  async openChatForShop(id: number, shopId: number) {
    const r = await this.support.mustGet(id, { shopId });
    const conversation = await this.prisma.conversation.upsert({
      where: { buyerId_sellerId: { buyerId: r.buyerId, sellerId: shopId } },
      create: { buyerId: r.buyerId, sellerId: shopId },
      update: {},
      select: { id: true },
    });
    return {
      conversationId: conversation.id,
      returnId: r.id,
      orderId: r.orderId,
    };
  }

  /** Duyệt: cấp mã vận đơn chiều về (hãng mô phỏng). */
  async approve(id: number, shopId: number, note?: string) {
    const r = await this.support.mustGet(id, { shopId });
    if (isNoGoodsReason(r.reason)) {
      // Chưa nhận được hàng: không có gì để gửi trả, shop đồng ý là hoàn tiền luôn.
      await this.refunds.refundWithoutReturn(r, shopId, {
        sellerNote: note?.trim() || null,
      });
      await this.support.notifyBuyer(
        r.buyerId,
        'Shop đồng ý hoàn tiền',
        `Yêu cầu #${r.id}: shop xác nhận bạn chưa nhận được hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
        r.id,
      );
      return this.support.withDetail(id);
    }
    const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
    await this.support.move(r, 'APPROVED', {
      sellerNote: note?.trim() || null,
      returnTrackingCode: code,
      approvedAt: new Date(),
    });
    await this.support.notifyBuyer(
      r.buyerId,
      'Shop đã đồng ý trả hàng',
      `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`,
      r.id,
    );
    return this.support.withDetail(id);
  }

  /**
   * UC25: shop khiếu nại yêu cầu trả hàng lên sàn thay vì tự quyết.
   * - Đang chờ shop xử lý (REQUESTED): shop cho rằng yêu cầu không hợp lệ (ảnh không khớp, quá hạn dùng...).
   * - Hàng trả đang về (SHIPPING_BACK): hàng nhận lại không đúng / bị hư do người mua → chưa hoàn tiền, chờ sàn.
   * Tiền vẫn bị giữ (DISPUTED nằm trong trạng thái mở) cho tới khi sàn phân xử (UC30).
   */
  async shopDispute(
    id: number,
    shopId: number,
    note: string,
    images: string[] = [],
  ) {
    const r = await this.support.mustGet(id, { shopId });
    if (!canShopDispute(r.status, r.resolution)) {
      throw new BadRequestException(
        'Chỉ khiếu nại được khi yêu cầu đang chờ shop xử lý hoặc hàng trả đang gửi về shop, và sàn chưa kết luận.',
      );
    }
    await this.support.move(r, 'DISPUTED', {
      disputedBy: 'SHOP',
      disputedFrom: r.status,
      shopDisputeNote: note.trim(),
      shopDisputeImages: images,
    });
    await this.support.notifyBuyer(
      r.buyerId,
      'Shop đã chuyển yêu cầu trả hàng lên sàn',
      `Yêu cầu #${r.id}: shop khiếu nại "${note.trim()}". Sàn sẽ xem xét bằng chứng của hai bên và thông báo kết quả.`,
      r.id,
    );
    try {
      await this.notifications.broadcast(
        'ADMIN',
        'Khiếu nại trả hàng mới từ shop',
        `Yêu cầu #${r.id} (đơn #${r.orderId}) cần sàn phân xử.`,
        {
          referenceId: r.id,
          referenceType: 'RETURN',
        },
      );
    } catch (err) {
      this.logger.warn(
        `Báo admin khiếu nại #${r.id} lỗi: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return this.support.withDetail(id);
  }

  async reject(id: number, shopId: number, reason: string) {
    const r = await this.support.mustGet(id, { shopId });
    await this.support.move(r, 'REJECTED', { sellerNote: reason.trim() });
    await this.support.notifyBuyer(
      r.buyerId,
      'Shop từ chối trả hàng',
      `Yêu cầu #${r.id}: ${reason.trim()}. Bạn có thể khiếu nại để sàn xem xét.`,
      r.id,
    );
    return this.support.withDetail(id);
  }

  /**
   * Shop nhận hàng trả: chọn nhập lại kho / loại bỏ từng dòng, rồi hệ thống hoàn tiền (một transaction):
   * nhập kho qua sổ kho (RETURN_RESTOCK), ghi RefundRecord, trừ doanh thu ròng của shop.
   */
  async receive(
    id: number,
    shopId: number,
    actorId: number,
    dispositions: Array<{ itemId: number; disposition: 'RESTOCK' | 'DISCARD' }>,
  ) {
    const r = await this.support.mustGet(id, { shopId });
    if (!canMove(r.status, 'RECEIVED'))
      throw new BadRequestException(
        'Chỉ nhận hàng khi người mua đã gửi hàng về.',
      );
    const byItem = new Map(dispositions.map((d) => [d.itemId, d.disposition]));
    const missing = r.items.filter((i) => !byItem.has(i.id));
    if (missing.length)
      throw new BadRequestException('Chọn nhập kho hoặc loại bỏ cho mọi dòng.');

    const deduction = await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({
        where: { id, status: r.status },
        data: { status: 'RECEIVED', receivedAt: new Date() },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
        );
      for (const item of r.items) {
        const disposition = byItem.get(item.id)! as ReturnDisposition;
        await tx.returnItem.update({
          where: { id: item.id },
          data: { disposition },
        });
        if (disposition === 'RESTOCK') {
          await this.inventory.apply(tx, {
            skuId: item.skuId,
            delta: item.quantity,
            type: 'RETURN_RESTOCK',
            referenceType: 'RETURN_ITEM',
            referenceId: item.id,
            reason: `Nhập lại từ trả hàng #${r.id} (đơn #${r.orderId})`,
            actorId,
          });
        }
      }
      return this.refunds.refund(tx, { ...r, status: 'RECEIVED' }, actorId);
    });
    this.support.notifyWalletDeduction(deduction);
    await this.support.notifyBuyer(
      r.buyerId,
      'Đã ghi nhận khoản hoàn trả hàng',
      `Yêu cầu #${r.id}: shop đã nhận hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
      r.id,
    );
    return this.support.withDetail(id);
  }
}
