import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { MessageService } from '../../shared/messages/index.js';
import { WalletRepository } from '../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { OPEN_STATUSES, RETURN_WINDOW_DAYS } from '../returns/returns.core.js';
import { CreateWithdrawalDto, ReviewWithdrawalDto } from './dto/finance.dto.js';

/** Phí nền tảng cố định 5% trên doanh thu. */
const FEE_PERCENT = 0.05;

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepository: WalletRepository,
    private readonly messageService: MessageService,
    private readonly notificationService: NotificationService,
  ) {}

  private round2 = (n: number) => Math.round(n * 100) / 100;

  /**
   * Tạm giữ doanh thu (hệ thống tự động): doanh thu của đơn đã giao nhưng còn trong thời hạn đổi trả
   * (RETURN_WINDOW_DAYS ngày) hoặc đang có yêu cầu trả hàng thì chưa cho rút. Hết hạn, tiền tự mở khoá —
   * không cần tác vụ nào chạy, nên không thể "quên" mở khoá. Tránh trường hợp shop rút hết tiền rồi
   * khách mới trả hàng làm ví âm.
   */
  private async heldRevenue(shopId: number, walletId: number, db: Prisma.TransactionClient = this.prisma) {
    const now = Date.now();
    const cutoff = new Date(now - RETURN_WINDOW_DAYS * 86_400_000);
    const [recent, openReturns] = await Promise.all([
      // Thời điểm giao = lần chuyển sang DELIVERED gần nhất trong lịch sử đơn (giống cách tính hạn trả hàng)
      db.order.findMany({
        where: { createdById: shopId, status: 'DELIVERED', deletedAt: null, history: { some: { newStatus: 'DELIVERED', createdAt: { gt: cutoff } } } },
        select: { id: true, history: { where: { newStatus: 'DELIVERED' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } } },
      }),
      db.returnRequest.findMany({ where: { shopId, status: { in: [...OPEN_STATUSES] } }, select: { orderId: true } }),
    ]);
    const openIds = new Set(openReturns.map((r) => r.orderId));
    const openDelivered = openIds.size
      ? await db.order.findMany({ where: { id: { in: [...openIds] }, status: 'DELIVERED', deletedAt: null }, select: { id: true } })
      : [];
    const ids = [...new Set([...recent.map((o) => o.id), ...openDelivered.map((o) => o.id)])];
    if (!ids.length) return { held: 0, heldOrders: 0, nextReleaseAt: null as string | null };

    const revenues = await db.walletTransaction.findMany({
      where: { walletId, type: 'REVENUE', referenceType: 'ORDER', referenceId: { in: ids } },
      select: { referenceId: true, amount: true },
    });
    if (!revenues.length) return { held: 0, heldOrders: 0, nextReleaseAt: null as string | null };
    const credited = new Set(revenues.map((r) => r.referenceId));
    // Trả hàng một phần đã trừ ví → không giữ phần đó lần nữa
    const returns = await db.returnRequest.findMany({ where: { orderId: { in: [...credited] as number[] } }, select: { id: true } });
    const partial = returns.length
      ? await db.walletTransaction.aggregate({
          where: { walletId, referenceType: 'RETURN', referenceId: { in: returns.map((r) => r.id) } },
          _sum: { amount: true },
        })
      : { _sum: { amount: 0 } };
    const held = Math.max(0, this.round2(revenues.reduce((s, r) => s + r.amount, 0) + (partial._sum.amount ?? 0)));
    const releases = recent
      .filter((o) => credited.has(o.id) && !openIds.has(o.id) && o.history[0])
      .map((o) => o.history[0].createdAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000);
    return {
      held,
      heldOrders: credited.size,
      nextReleaseAt: releases.length ? new Date(Math.min(...releases)).toISOString() : null,
    };
  }

  async summary(userId: number) {
    const wallet = await this.walletRepository.getOrCreate(userId);
    const [totalRevenue, totalWithdrawn, pendingWithdrawal, hold] = await Promise.all([
      this.walletRepository.sumAmount(wallet.id, 'REVENUE'),
      this.walletRepository.sumAmount(wallet.id, 'WITHDRAW'),
      this.walletRepository.pendingWithdrawalSum(wallet.id),
      this.heldRevenue(userId, wallet.id),
    ]);
    // WITHDRAW lưu âm → đổi dấu cho số dương
    return {
      balance: wallet.balance,
      pendingWithdrawal,
      available: Math.max(0, this.round2(wallet.balance - pendingWithdrawal - hold.held)),
      held: hold.held,
      heldOrders: hold.heldOrders,
      nextReleaseAt: hold.nextReleaseAt,
      totalRevenue,
      totalWithdrawn: -totalWithdrawn,
    };
  }

  async transactions(userId: number, page: number, limit: number) {
    const wallet = await this.walletRepository.getOrCreate(userId);
    const { rows, total } = await this.walletRepository.transactions(
      wallet.id,
      page,
      limit,
    );
    return { data: rows, total, page, limit };
  }

  async createWithdrawal(userId: number, dto: CreateWithdrawalDto) {
    if (dto.amount <= 0) {
      throw new BadRequestException(this.messageService.t('invalidWithdrawalAmount'));
    }
    // Khóa ví để hai yêu cầu đồng thời không cùng vượt qua kiểm tra số dư (Đ1.7).
    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.walletRepository.lockForUpdate(userId, tx);
      const pending = await this.walletRepository.pendingWithdrawalSum(wallet.id, tx);
      if (dto.amount > wallet.balance) {
        throw new BadRequestException(this.messageService.t('insufficientBalance'));
      }
      if (dto.amount > this.round2(wallet.balance - pending)) {
        throw new BadRequestException(this.messageService.t('withdrawalExceedsAvailable'));
      }
      const { held } = await this.heldRevenue(userId, wallet.id, tx);
      if (held > 0 && dto.amount > this.round2(wallet.balance - pending - held)) {
        throw new BadRequestException(
          `Số tiền rút vượt số dư khả dụng: ${held.toLocaleString('vi-VN')}đ doanh thu đang tạm giữ trong thời hạn đổi trả ${RETURN_WINDOW_DAYS} ngày.`,
        );
      }
      return this.walletRepository.createWithdrawal(
        {
          walletId: wallet.id,
          sellerId: userId,
          amount: dto.amount,
          bankName: dto.bankName.trim(),
          bankAccount: dto.bankAccount.trim(),
          bankHolder: dto.bankHolder.trim(),
        },
        tx,
      );
    });
  }

  async listWithdrawals(userId: number, page: number, limit: number) {
    const { rows, total } = await this.walletRepository.listWithdrawals({
      sellerId: userId,
      page,
      limit,
    });
    return { data: rows, total, page, limit };
  }

  async listAllWithdrawals(status: string | undefined, page: number, limit: number) {
    const { rows, total } = await this.walletRepository.listWithdrawals({
      status,
      page,
      limit,
    });
    return { data: rows, total, page, limit };
  }

  async reviewWithdrawal(id: number, dto: ReviewWithdrawalDto, reviewerId: number) {
    const withdrawal = await this.walletRepository.findWithdrawalById(id);
    if (!withdrawal) {
      throw new BadRequestException(this.messageService.t('withdrawalNotFound'));
    }
    if (withdrawal.status !== 'PENDING') {
      throw new BadRequestException(this.messageService.t('withdrawalAlreadyReviewed'));
    }

    if (dto.status === 'APPROVED') {
      await this.prisma.$transaction(async (tx) => {
        // Claim trước: hai admin duyệt cùng lúc thì chỉ một lần trừ ví.
        const claimed = await tx.withdrawalRequest.updateMany({
          where: { id: withdrawal.id, status: 'PENDING' },
          data: {
            status: 'APPROVED',
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            note: dto.note ?? null,
          },
        });
        if (claimed.count !== 1) {
          throw new BadRequestException(this.messageService.t('withdrawalAlreadyReviewed'));
        }
        const wallet = await this.walletRepository.lockForUpdate(withdrawal.sellerId, tx);
        if (withdrawal.amount > wallet.balance) {
          throw new BadRequestException(this.messageService.t('insufficientBalance'));
        }
        const balanceAfter = this.round2(wallet.balance - withdrawal.amount);
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'WITHDRAW',
            amount: -withdrawal.amount,
            balanceAfter,
            referenceType: 'WITHDRAWAL',
            referenceId: withdrawal.id,
            note: 'Rút tiền về tài khoản ngân hàng',
          },
        });
      });
    } else {
      const claimed = await this.prisma.withdrawalRequest.updateMany({
        where: { id: withdrawal.id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          note: dto.note ?? null,
        },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException(this.messageService.t('withdrawalAlreadyReviewed'));
      }
    }

    void this.notificationService.notifyShop(withdrawal.sellerId, {
      type: 'WALLET',
      title: 'Yêu cầu rút tiền',
      message: `Yêu cầu rút ${withdrawal.amount.toLocaleString()}đ đã bị ${dto.status === 'APPROVED' ? 'chấp nhận' : 'từ chối'}`,
      referenceId: withdrawal.id,
      referenceType: 'WITHDRAWAL',
    });

    return this.walletRepository.findWithdrawalById(id);
  }

  /** Đơn giao thành công → cộng doanh thu (sau phí 5%) vào ví từng seller. */
  async creditOrderRevenue(orderId: number) {
    await this.prisma.$transaction(async (tx) => {
      for (const sellerId of await this.orderSellerIds(tx, orderId)) {
        const wallet = await this.walletRepository.lockForUpdate(sellerId, tx);

        // Idempotency: bỏ qua nếu đã ghi doanh thu đơn này cho seller
        const existing = await tx.walletTransaction.findFirst({
          where: { walletId: wallet.id, referenceType: 'ORDER', referenceId: orderId, type: 'REVENUE' },
        });
        if (existing) continue;

        const net = this.round2((await this.sellerGross(tx, orderId, sellerId)) * (1 - FEE_PERCENT));
        if (net <= 0) continue;
        const balanceAfter = this.round2(wallet.balance + net);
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
            note: `Doanh thu đơn #${orderId} (phí ${FEE_PERCENT * 100}%)`,
          },
        });

        void this.notificationService.notifyShop(sellerId, {
          type: 'WALLET',
          title: 'Nhận doanh thu',
          message: `Bạn nhận được ${net.toLocaleString()}đ từ đơn hàng #${orderId}`,
          referenceId: orderId,
          referenceType: 'ORDER',
        });
      }
    });
  }

  /** Đơn trả hàng từ DELIVERED → hoàn doanh thu (đã trừ phí). */
  async refundOrderRevenue(orderId: number) {
    await this.prisma.$transaction(async (tx) => {
      for (const sellerId of await this.orderSellerIds(tx, orderId)) {
        // Seller chưa có ví (đơn chưa từng ghi doanh thu) → bỏ qua
        const existingWallet = await tx.wallet.findUnique({ where: { userId: sellerId } });
        if (!existingWallet) continue;
        const wallet = await this.walletRepository.lockForUpdate(sellerId, tx);

        // Idempotency: bỏ qua nếu đã hoàn doanh thu đơn này cho seller
        const existing = await tx.walletTransaction.findFirst({
          where: { walletId: wallet.id, referenceType: 'ORDER', referenceId: orderId, type: 'REFUND' },
        });
        if (existing) continue;

        const refund = this.round2((await this.sellerGross(tx, orderId, sellerId)) * (1 - FEE_PERCENT));
        if (refund <= 0) continue;
        const balanceAfter = this.round2(wallet.balance - refund);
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

        void this.notificationService.notifyShop(sellerId, {
          type: 'WALLET',
          title: 'Hoàn doanh thu',
          message: `Ví của bạn bị trừ ${refund.toLocaleString()}đ do đơn hàng #${orderId} bị hoàn trả`,
          referenceId: orderId,
          referenceType: 'ORDER',
        });
      }
    });
  }

  private async orderSellerIds(tx: Prisma.TransactionClient, orderId: number) {
    const rows = await tx.productSKUSnapshot.findMany({
      where: { orderId },
      select: { sku: { select: { product: { select: { createdById: true } } } } },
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

  private async sellerGross(tx: Prisma.TransactionClient, orderId: number, sellerId: number) {
    const rows = await tx.productSKUSnapshot.findMany({
      where: { orderId, sku: { product: { createdById: sellerId } } },
      select: { price: true, quantity: true },
    });
    return rows.reduce((sum, r) => sum + r.price * r.quantity, 0);
  }
}
