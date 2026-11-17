import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { WalletRepository } from '../../../shared/repositories/wallet.repository.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  lineAmount,
  orderMerchandiseTotal,
  platformFee,
  PLATFORM_FEE_PERCENT,
  sellerNet,
  toDong,
} from '../../../shared/utils/money.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  OPEN_STATUSES,
  RETURN_WINDOW_DAYS,
} from '../../logistics/returns/returns.core.js';

/**
 * Số đơn tối đa job ghi bù xử lý mỗi lượt. Job quét MỌI đơn đã giao chưa có doanh thu (cùng điều kiện với
 * mục "Đơn đã giao chưa ghi doanh thu" của trang đối soát), không giới hạn thời gian giao, nên đơn cũ
 * cũng được ghi bù; đơn dư ra để lượt sau.
 */
const CREDIT_SWEEP_BATCH = 200;

/** Doanh thu vào ví shop: ghi có khi đơn hoàn tất, hoàn lại khi trả hàng, tính tiền đang tạm giữ. */
@Injectable()
export class WalletRevenueService implements OnModuleInit {
  private readonly logger = new Logger(WalletRevenueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepository: WalletRepository,
    private readonly notificationService: NotificationService,
    private readonly jobs: JobRunnerService,
  ) {}

  onModuleInit() {
    // Ghi doanh thu chạy ngay khi đơn chuyển Đã giao; nếu bước đó lỗi (tiến trình dừng, DB bận…)
    // job này tìm đơn đã giao mà ví chưa có doanh thu và ghi bù. creditOrderRevenue chống ghi trùng.
    this.jobs.registerRecurring('finance:credit-missing', 5 * 60_000, () =>
      this.creditMissingRevenue(),
    );
  }

  async creditMissingRevenue() {
    const missing = await this.prisma.$queryRaw<Array<{ id: number }>>`
      SELECT o.id FROM "Order" o
       WHERE o.status = 'DELIVERED' AND o."deletedAt" IS NULL AND o."createdById" IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM "WalletTransaction" t WHERE t.type = 'REVENUE' AND t."referenceType" = 'ORDER' AND t."referenceId" = o.id)
       ORDER BY o.id
       LIMIT ${CREDIT_SWEEP_BATCH}`;
    for (const o of missing) {
      try {
        await this.creditOrderRevenue(o.id);
        this.logger.warn(`Ghi bù doanh thu đơn #${o.id}`);
      } catch (e) {
        this.logger.error(
          `Ghi bù doanh thu đơn #${o.id} lỗi: ${(e as Error).message}`,
        );
      }
    }
  }

  /**
   * Tạm giữ doanh thu (hệ thống tự động): doanh thu của đơn đã giao nhưng còn trong thời hạn đổi trả
   * (RETURN_WINDOW_DAYS ngày) hoặc đang có yêu cầu trả hàng thì chưa cho rút. Hết hạn, tiền tự mở khoá —
   * không cần tác vụ nào chạy, nên không thể "quên" mở khoá. Tránh trường hợp shop rút hết tiền rồi
   * khách mới trả hàng làm ví âm.
   */
  async heldRevenue(
    shopId: number,
    walletId: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const now = Date.now();
    const cutoff = new Date(now - RETURN_WINDOW_DAYS * 86_400_000);
    const [recent, openReturns] = await Promise.all([
      // Thời điểm giao = lần chuyển sang DELIVERED gần nhất trong lịch sử đơn (giống cách tính hạn trả hàng)
      db.order.findMany({
        where: {
          createdById: shopId,
          status: 'DELIVERED',
          deletedAt: null,
          history: {
            some: { newStatus: 'DELIVERED', createdAt: { gt: cutoff } },
          },
        },
        select: {
          id: true,
          history: {
            where: { newStatus: 'DELIVERED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
        },
      }),
      db.returnRequest.findMany({
        where: { shopId, status: { in: [...OPEN_STATUSES] } },
        select: { orderId: true },
      }),
    ]);
    const openIds = new Set(openReturns.map((r) => r.orderId));
    const openDelivered = openIds.size
      ? await db.order.findMany({
          where: {
            id: { in: [...openIds] },
            status: 'DELIVERED',
            deletedAt: null,
          },
          select: { id: true },
        })
      : [];
    const ids = [
      ...new Set([
        ...recent.map((o) => o.id),
        ...openDelivered.map((o) => o.id),
      ]),
    ];
    if (!ids.length)
      return { held: 0, heldOrders: 0, nextReleaseAt: null as string | null };

    const revenues = await db.walletTransaction.findMany({
      where: {
        walletId,
        type: 'REVENUE',
        referenceType: 'ORDER',
        referenceId: { in: ids },
      },
      select: { referenceId: true, amount: true },
    });
    if (!revenues.length)
      return { held: 0, heldOrders: 0, nextReleaseAt: null as string | null };
    const credited = new Set(revenues.map((r) => r.referenceId));
    // Trả hàng một phần đã trừ ví → không giữ phần đó lần nữa
    const returns = await db.returnRequest.findMany({
      where: { orderId: { in: [...credited] as number[] } },
      select: { id: true },
    });
    const partial = returns.length
      ? await db.walletTransaction.aggregate({
          where: {
            walletId,
            referenceType: 'RETURN',
            referenceId: { in: returns.map((r) => r.id) },
          },
          _sum: { amount: true },
        })
      : { _sum: { amount: 0n } };
    const held = Math.max(
      0,
      revenues.reduce((s, r) => s + toDong(r.amount), 0) +
        toDong(partial._sum.amount),
    );
    const releases = recent
      .filter((o) => credited.has(o.id) && !openIds.has(o.id) && o.history[0])
      .map(
        (o) =>
          o.history[0].createdAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000,
      );
    return {
      held,
      heldOrders: credited.size,
      nextReleaseAt: releases.length
        ? new Date(Math.min(...releases)).toISOString()
        : null,
    };
  }

  /** Đơn giao thành công → cộng doanh thu (sau phí 5%) vào ví từng seller. */
  async creditOrderRevenue(orderId: number) {
    const credited: Array<{
      sellerId: number;
      net: number;
      balanceAfter: number;
    }> = [];
    await this.prisma.$transaction(async (tx) => {
      for (const sellerId of await this.orderSellerIds(tx, orderId)) {
        const wallet = await this.walletRepository.lockForUpdate(sellerId, tx);

        // Idempotency: bỏ qua nếu đã ghi doanh thu đơn này cho seller
        const existing = await tx.walletTransaction.findFirst({
          where: {
            walletId: wallet.id,
            referenceType: 'ORDER',
            referenceId: orderId,
            type: 'REVENUE',
          },
        });
        if (existing) continue;

        const gross = await this.sellerGross(tx, orderId, sellerId);
        const net = sellerNet(gross);
        if (net <= 0) continue;
        const balanceAfter = wallet.balance + net;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'REVENUE',
            amount: net,
            balanceAfter,
            referenceType: 'ORDER',
            referenceId: orderId,
            note: `Doanh thu đơn #${orderId}: ${gross.toLocaleString('vi-VN')}đ − phí sàn ${PLATFORM_FEE_PERCENT}% ${platformFee(gross).toLocaleString('vi-VN')}đ`,
          },
        });

        credited.push({ sellerId, net, balanceAfter });
      }
    });
    // UC36: báo sau khi đã commit (transaction lỗi thì không báo nhầm).
    for (const c of credited) {
      void this.notificationService.notifyWalletChange(
        c.sellerId,
        {
          title: 'Nhận doanh thu',
          message: `Bạn nhận được ${c.net.toLocaleString('vi-VN')}đ từ đơn hàng #${orderId} (đã trừ phí sàn ${PLATFORM_FEE_PERCENT}%)`,
          referenceId: orderId,
          referenceType: 'ORDER',
        },
        { amount: c.net, balanceAfter: c.balanceAfter },
      );
    }
  }

  /** Đơn trả hàng từ DELIVERED → hoàn doanh thu (đã trừ phí). */
  async refundOrderRevenue(orderId: number) {
    const refunded: Array<{
      sellerId: number;
      refund: number;
      balanceAfter: number;
    }> = [];
    await this.prisma.$transaction(async (tx) => {
      for (const sellerId of await this.orderSellerIds(tx, orderId)) {
        // Seller chưa có ví (đơn chưa từng ghi doanh thu) → bỏ qua
        const existingWallet = await tx.wallet.findUnique({
          where: { userId: sellerId },
        });
        if (!existingWallet) continue;
        const wallet = await this.walletRepository.lockForUpdate(sellerId, tx);

        // Hoàn đúng phần doanh thu đơn này còn trong ví (đã trừ các lần trả hàng một phần trước đó).
        // Gọi lặp: phần còn lại = 0 → bỏ qua, nên không trừ hai lần.
        const refund = await this.walletRepository.orderRevenueRemaining(
          wallet.id,
          orderId,
          tx,
        );
        if (refund <= 0) continue;
        const balanceAfter = wallet.balance - refund;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'REFUND',
            amount: -refund,
            balanceAfter,
            referenceType: 'ORDER',
            referenceId: orderId,
            note: `Hoàn doanh thu đơn #${orderId}`,
          },
        });

        refunded.push({ sellerId, refund, balanceAfter });
      }
    });
    for (const r of refunded) {
      void this.notificationService.notifyWalletChange(
        r.sellerId,
        {
          title: 'Hoàn doanh thu',
          message: `Ví của bạn bị trừ ${r.refund.toLocaleString('vi-VN')}đ do đơn hàng #${orderId} bị hoàn trả`,
          referenceId: orderId,
          referenceType: 'ORDER',
        },
        { amount: -r.refund, balanceAfter: r.balanceAfter },
      );
    }
  }

  private async orderSellerIds(tx: Prisma.TransactionClient, orderId: number) {
    const rows = await tx.productSKUSnapshot.findMany({
      where: { orderId },
      select: {
        sku: { select: { product: { select: { createdById: true } } } },
      },
      distinct: ['skuId'],
    });
    return [
      ...new Set(
        rows
          .map((r) => r.sku.product.createdById)
          .filter((id): id is number => id != null),
      ),
    ];
  }

  /**
   * Doanh thu của shop trong đơn = tiền hàng sau mọi giảm giá, không gồm phí ship.
   * Đơn thuộc một shop (mọi đơn mới): lấy từ tổng tiền của đơn. Đơn cũ nhiều shop: cộng thành tiền từng dòng.
   */
  private async sellerGross(
    tx: Prisma.TransactionClient,
    orderId: number,
    sellerId: number,
  ) {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        createdById: true,
        totalAmount: true,
        shippingFee: true,
        shippingDiscount: true,
      },
    });
    if (order.createdById === sellerId && order.totalAmount > 0)
      return orderMerchandiseTotal(order);
    const rows = await tx.productSKUSnapshot.findMany({
      where: { orderId, sku: { product: { createdById: sellerId } } },
      select: { price: true, quantity: true, lineTotal: true },
    });
    return rows.reduce((sum, r) => sum + lineAmount(r), 0);
  }
}
