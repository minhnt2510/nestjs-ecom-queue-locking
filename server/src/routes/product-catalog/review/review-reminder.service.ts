import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';

const HOUR = 3_600_000;
/** Nhắc sau khi giao ít nhất ngần này giờ (để khách kịp dùng thử) … */
export const REVIEW_REMIND_AFTER_HOURS = 24;
/** … và chỉ quét các đơn giao trong ngần này giờ gần đây (đơn cũ hơn thì thôi không nhắc). */
const REVIEW_REMIND_WINDOW_HOURS = 72;

/**
 * Hệ thống tự động: nhắc người mua đánh giá sau khi nhận hàng.
 * Lượt quét mỗi giờ tạo một job `review:remind` cho từng đơn với dedupeKey theo đơn —
 * hàng đợi bỏ qua job trùng, nên mỗi đơn chỉ được nhắc đúng một lần dù quét nhiều lần hay nhiều tiến trình.
 */
@Injectable()
export class ReviewReminderService implements OnModuleInit {
  private readonly logger = new Logger(ReviewReminderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.register('review:remind', async (payload) => {
      await this.remind((payload as { orderId: number }).orderId);
    });
    this.jobs.registerRecurring('review:remind-scan', 60 * 60_000, async () => {
      await this.scan();
    });
  }

  async scan(now = new Date()) {
    const to = new Date(now.getTime() - REVIEW_REMIND_AFTER_HOURS * HOUR);
    const from = new Date(now.getTime() - REVIEW_REMIND_WINDOW_HOURS * HOUR);
    const orders = await this.prisma.order.findMany({
      where: {
        status: 'DELIVERED',
        deletedAt: null,
        history: {
          some: { newStatus: 'DELIVERED', createdAt: { gte: from, lte: to } },
        },
      },
      select: { id: true },
      take: 500,
    });
    let queued = 0;
    for (const o of orders) {
      if (
        await this.jobs.enqueue(
          'review:remind',
          { orderId: o.id },
          { dedupeKey: `review-remind:${o.id}`, maxAttempts: 3 },
        )
      )
        queued++;
    }
    if (queued) this.logger.log(`Xếp lịch nhắc đánh giá cho ${queued} đơn`);
    return queued;
  }

  /** Gửi nhắc nếu người mua chưa đánh giá sản phẩm nào của đơn kể từ khi nhận hàng */
  async remind(orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, status: 'DELIVERED', deletedAt: null },
      select: {
        id: true,
        userId: true,
        snapshots: {
          select: { productName: true, sku: { select: { productId: true } } },
        },
        history: {
          where: { newStatus: 'DELIVERED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
      },
    });
    if (!order || !order.snapshots.length) return;
    const productIds = [
      ...new Set(order.snapshots.map((s) => s.sku.productId)),
    ];
    const reviewed = await this.prisma.review.count({
      where: {
        userId: order.userId,
        productId: { in: productIds },
        createdAt: { gte: order.history[0]?.createdAt ?? new Date(0) },
      },
    });
    if (reviewed > 0) return;
    const first = order.snapshots[0].productName;
    await this.notifications.notify({
      userId: order.userId,
      type: 'REVIEW',
      title: '⭐ Bạn thấy sản phẩm thế nào?',
      message: `Đơn #${order.id}: đánh giá "${first}"${order.snapshots.length > 1 ? ` và ${order.snapshots.length - 1} sản phẩm khác` : ''} để giúp người mua khác lựa chọn.`,
      referenceId: order.id,
      referenceType: 'ORDER',
    });
  }
}
