import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { MessageService } from '../../../shared/messages/index.js';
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
import {
  CompletePayoutBatchDto,
  CreatePayoutBatchDto,
  CreateWithdrawalDto,
  MarkPayoutDto,
  PayoutAccountDto,
  ReviewWithdrawalDto,
} from './dto/finance.dto.js';
import {
  approvalError,
  batchStatusFor,
  buildPayoutCsv,
  MAX_BATCH_ITEMS,
  MIN_WITHDRAWAL,
  normalizeAccountNumber,
  normalizeHolderName,
  withdrawalRequestError,
  type WithdrawalStatusName,
} from './payout.core.js';

const SELLER_SELECT = {
  select: { id: true, name: true, shopName: true },
} as const;

/**
 * Số đơn tối đa job ghi bù xử lý mỗi lượt. Job quét MỌI đơn đã giao chưa có doanh thu (cùng điều kiện với
 * mục "Đơn đã giao chưa ghi doanh thu" của trang đối soát), không giới hạn thời gian giao, nên đơn cũ
 * cũng được ghi bù; đơn dư ra để lượt sau.
 */
const CREDIT_SWEEP_BATCH = 200;

@Injectable()
export class FinanceService implements OnModuleInit {
  private readonly logger = new Logger(FinanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepository: WalletRepository,
    private readonly messageService: MessageService,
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
  private async heldRevenue(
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

  async summary(userId: number) {
    const wallet = await this.walletRepository.getOrCreate(userId);
    const [
      totalRevenue,
      totalWithdrawn,
      reversed,
      pendingWithdrawal,
      paying,
      hold,
    ] = await Promise.all([
      this.walletRepository.sumAmount(wallet.id, 'REVENUE'),
      this.walletRepository.sumAmount(wallet.id, 'WITHDRAW'),
      this.walletRepository.sumAmount(wallet.id, 'WITHDRAW_REVERSAL'),
      this.walletRepository.pendingWithdrawalSum(wallet.id),
      this.prisma.withdrawalRequest.aggregate({
        where: { walletId: wallet.id, status: 'APPROVED' },
        _sum: { amount: true },
      }),
      this.heldRevenue(userId, wallet.id),
    ]);
    // WITHDRAW lưu âm, WITHDRAW_REVERSAL (chuyển lỗi, trả lại ví) lưu dương → đổi dấu cho số dương
    return {
      balance: wallet.balance,
      pendingWithdrawal,
      available: Math.max(0, wallet.balance - pendingWithdrawal - hold.held),
      held: hold.held,
      heldOrders: hold.heldOrders,
      nextReleaseAt: hold.nextReleaseAt,
      payingWithdrawal: toDong(paying._sum.amount),
      minWithdrawal: MIN_WITHDRAWAL,
      totalRevenue,
      totalWithdrawn: -(totalWithdrawn + reversed),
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
    const bank = await this.withdrawalBank(userId, dto);
    // Khóa ví để hai yêu cầu đồng thời không cùng vượt qua kiểm tra số dư (Đ1.7).
    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.walletRepository.lockForUpdate(userId, tx);
      const pending = await this.walletRepository.pendingWithdrawalSum(
        wallet.id,
        tx,
      );
      const { held } = await this.heldRevenue(userId, wallet.id, tx);
      const error = withdrawalRequestError({
        amount: dto.amount,
        balance: wallet.balance,
        pending,
        held,
      });
      if (error) throw new BadRequestException(error);
      return this.walletRepository.createWithdrawal(
        { walletId: wallet.id, sellerId: userId, amount: dto.amount, ...bank },
        tx,
      );
    });
  }

  /** Thông tin ngân hàng của lệnh rút: nhập trực tiếp, hoặc lấy tài khoản nhận tiền shop đã lưu. */
  private async withdrawalBank(userId: number, dto: CreateWithdrawalDto) {
    if (
      dto.bankName?.trim() ||
      dto.bankAccount?.trim() ||
      dto.bankHolder?.trim()
    ) {
      const bankAccount = normalizeAccountNumber(dto.bankAccount ?? '');
      const bankHolder = normalizeHolderName(dto.bankHolder ?? '');
      if (!dto.bankName?.trim() || !bankAccount || bankHolder.length < 2) {
        throw new BadRequestException(
          'Thông tin ngân hàng chưa đủ: cần tên ngân hàng, số tài khoản (6–19 chữ số) và chủ tài khoản.',
        );
      }
      return { bankName: dto.bankName.trim(), bankAccount, bankHolder };
    }
    const saved = await this.prisma.shopPayoutAccount.findUnique({
      where: { userId },
    });
    if (!saved)
      throw new BadRequestException(
        'Shop chưa có tài khoản nhận tiền. Hãy lưu tài khoản ngân hàng trước khi rút.',
      );
    return {
      bankName: saved.bankName,
      bankAccount: saved.accountNumber,
      bankHolder: saved.accountHolder,
    };
  }

  async getPayoutAccount(userId: number) {
    const account = await this.prisma.shopPayoutAccount.findUnique({
      where: { userId },
      select: {
        bankName: true,
        accountNumber: true,
        accountHolder: true,
        updatedAt: true,
      },
    });
    return { account };
  }

  async savePayoutAccount(userId: number, dto: PayoutAccountDto) {
    const accountNumber = normalizeAccountNumber(dto.accountNumber);
    if (!accountNumber)
      throw new BadRequestException('Số tài khoản phải gồm 6–19 chữ số.');
    const accountHolder = normalizeHolderName(dto.accountHolder);
    if (accountHolder.length < 2)
      throw new BadRequestException('Tên chủ tài khoản không hợp lệ.');
    const data = {
      bankName: dto.bankName.trim(),
      accountNumber,
      accountHolder,
    };
    await this.prisma.shopPayoutAccount.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
    return this.getPayoutAccount(userId);
  }

  async listWithdrawals(userId: number, page: number, limit: number) {
    const { rows, total } = await this.walletRepository.listWithdrawals({
      sellerId: userId,
      page,
      limit,
    });
    return { data: rows, total, page, limit };
  }

  async listAllWithdrawals(
    status: string | undefined,
    page: number,
    limit: number,
  ) {
    const { rows, total } = await this.walletRepository.listWithdrawals({
      status,
      page,
      limit,
    });
    return { data: rows, total, page, limit };
  }

  async reviewWithdrawal(
    id: number,
    dto: ReviewWithdrawalDto,
    reviewerId: number,
  ) {
    const withdrawal = await this.walletRepository.findWithdrawalById(id);
    if (!withdrawal) {
      throw new BadRequestException(
        this.messageService.t('withdrawalNotFound'),
      );
    }
    if (withdrawal.status !== 'PENDING') {
      throw new BadRequestException(
        this.messageService.t('withdrawalAlreadyReviewed'),
      );
    }

    let approvedBalance: number | null = null;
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
          throw new BadRequestException(
            this.messageService.t('withdrawalAlreadyReviewed'),
          );
        }
        const wallet = await this.walletRepository.lockForUpdate(
          withdrawal.sellerId,
          tx,
        );
        // Kiểm tra lại tại thời điểm duyệt: sau khi shop gửi yêu cầu có thể có đơn bị trả hàng.
        const { held } = await this.heldRevenue(
          withdrawal.sellerId,
          wallet.id,
          tx,
        );
        const error = approvalError({
          amount: withdrawal.amount,
          balance: wallet.balance,
          held,
        });
        if (error) throw new BadRequestException(error);
        const balanceAfter = wallet.balance - withdrawal.amount;
        approvedBalance = balanceAfter;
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
            note: `Rút tiền về ${withdrawal.bankName} ${withdrawal.bankAccount} (lệnh #${withdrawal.id})`,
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
        throw new BadRequestException(
          this.messageService.t('withdrawalAlreadyReviewed'),
        );
      }
    }

    // UC36: thông báo trong ứng dụng + email biến động số dư (duyệt thì ví bị trừ, từ chối thì không đổi)
    void this.notificationService.notifyWalletChange(
      withdrawal.sellerId,
      {
        title:
          dto.status === 'APPROVED'
            ? 'Yêu cầu rút tiền đã được duyệt'
            : 'Yêu cầu rút tiền bị từ chối',
        message:
          dto.status === 'APPROVED'
            ? `Yêu cầu rút ${withdrawal.amount.toLocaleString('vi-VN')}đ đã được duyệt, sàn sẽ chuyển tiền trong đợt chi gần nhất`
            : `Yêu cầu rút ${withdrawal.amount.toLocaleString('vi-VN')}đ đã bị từ chối${dto.note ? `: ${dto.note}` : ''}`,
        referenceId: withdrawal.id,
        referenceType: 'WITHDRAWAL',
      },
      {
        amount: dto.status === 'APPROVED' ? -withdrawal.amount : 0,
        balanceAfter: approvedBalance,
      },
    );

    return this.walletRepository.findWithdrawalById(id);
  }

  // ───────────────────────── Chi trả (admin) ─────────────────────────

  /**
   * Đánh dấu kết quả chuyển tiền của một lệnh đã duyệt. Đã chi: lưu mã giao dịch ngân hàng.
   * Chi lỗi (sai số tài khoản, tài khoản bị khóa…): trả lại ví đúng số đã trừ lúc duyệt.
   * Claim theo trạng thái APPROVED nên hai admin thao tác cùng lúc chỉ một lần có hiệu lực.
   */
  async markPayout(id: number, dto: MarkPayoutDto, adminId: number) {
    const w = await this.prisma.withdrawalRequest.findUnique({ where: { id } });
    if (!w)
      throw new BadRequestException(
        this.messageService.t('withdrawalNotFound'),
      );
    if (w.status !== 'APPROVED')
      throw new BadRequestException(
        'Chỉ đánh dấu được lệnh đã duyệt đang chờ chuyển tiền.',
      );
    const amount = toDong(w.amount);
    let reversedBalance: number | null = null;
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.withdrawalRequest.updateMany({
        where: { id, status: 'APPROVED' },
        data:
          dto.result === 'PAID'
            ? {
                status: 'PAID',
                paidAt: new Date(),
                bankReference: dto.bankReference || null,
              }
            : { status: 'FAILED', failureReason: dto.reason ?? null },
      });
      if (claimed.count !== 1)
        throw new BadRequestException(
          this.messageService.t('withdrawalAlreadyReviewed'),
        );
      if (dto.result === 'FAILED') {
        const wallet = await this.walletRepository.lockForUpdate(
          w.sellerId,
          tx,
        );
        const balanceAfter = wallet.balance + amount;
        reversedBalance = balanceAfter;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'WITHDRAW_REVERSAL',
            amount,
            balanceAfter,
            referenceType: 'WITHDRAWAL',
            referenceId: id,
            note: `Hoàn lại lệnh rút #${id}: chuyển tiền không thành công`,
          },
        });
      }
      if (w.payoutBatchId) await this.refreshBatch(tx, w.payoutBatchId);
    });
    this.logger.log(`Lệnh rút #${id} → ${dto.result} bởi admin #${adminId}`);
    void this.notificationService.notifyWalletChange(
      w.sellerId,
      {
        title:
          dto.result === 'PAID'
            ? 'Đã chuyển tiền rút'
            : 'Chuyển tiền rút không thành công',
        message:
          dto.result === 'PAID'
            ? `Sàn đã chuyển ${amount.toLocaleString('vi-VN')}đ về ${w.bankName} ${w.bankAccount}${dto.bankReference ? ` (mã GD ${dto.bankReference})` : ''}`
            : `Lệnh rút ${amount.toLocaleString('vi-VN')}đ không chuyển được (${dto.reason}). Tiền đã được trả lại ví, hãy kiểm tra tài khoản nhận tiền.`,
        referenceId: id,
        referenceType: 'WITHDRAWAL',
      },
      // Đã chi: ví đã trừ lúc duyệt nên không đổi; chi lỗi: tiền được cộng trả lại ví.
      {
        amount: dto.result === 'PAID' ? 0 : amount,
        balanceAfter: reversedBalance,
      },
    );
    return this.walletRepository.findWithdrawalById(id);
  }

  /** Gom các lệnh đã duyệt chưa thuộc đợt chi nào thành một đợt chi mới. */
  async createPayoutBatch(dto: CreatePayoutBatchDto, adminId: number) {
    const candidates = await this.prisma.withdrawalRequest.findMany({
      where: {
        status: 'APPROVED',
        payoutBatchId: null,
        ...(dto.withdrawalIds?.length ? { id: { in: dto.withdrawalIds } } : {}),
      },
      select: { id: true },
      orderBy: { reviewedAt: 'asc' },
      take: MAX_BATCH_ITEMS,
    });
    if (!candidates.length)
      throw new BadRequestException(
        'Không có lệnh đã duyệt nào đang chờ vào đợt chi.',
      );
    const batchId = await this.prisma.$transaction(async (tx) => {
      const batch = await tx.payoutBatch.create({
        data: {
          totalAmount: 0,
          itemCount: 0,
          createdById: adminId,
          note: dto.note || null,
        },
      });
      // Claim: lệnh vừa bị đợt chi khác lấy hoặc đổi trạng thái thì không vào đợt này
      const claimed = await tx.withdrawalRequest.updateMany({
        where: {
          id: { in: candidates.map((c) => c.id) },
          status: 'APPROVED',
          payoutBatchId: null,
        },
        data: { payoutBatchId: batch.id },
      });
      if (!claimed.count)
        throw new BadRequestException('Các lệnh đã được đưa vào đợt chi khác.');
      const agg = await tx.withdrawalRequest.aggregate({
        where: { payoutBatchId: batch.id },
        _sum: { amount: true },
        _count: true,
      });
      await tx.payoutBatch.update({
        where: { id: batch.id },
        data: { totalAmount: agg._sum.amount ?? 0n, itemCount: agg._count },
      });
      return batch.id;
    });
    return this.getPayoutBatch(batchId);
  }

  async listPayoutBatches(page: number, limit: number) {
    const [rows, total] = await Promise.all([
      this.prisma.payoutBatch.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payoutBatch.count(),
    ]);
    const counts = rows.length
      ? await this.prisma.withdrawalRequest.groupBy({
          by: ['payoutBatchId', 'status'],
          where: { payoutBatchId: { in: rows.map((r) => r.id) } },
          _count: true,
        })
      : [];
    const count = (batchId: number, status: WithdrawalStatusName) =>
      counts.find((c) => c.payoutBatchId === batchId && c.status === status)
        ?._count ?? 0;
    return {
      data: rows.map((b) => ({
        ...this.batchOut(b),
        paidCount: count(b.id, 'PAID'),
        failedCount: count(b.id, 'FAILED'),
      })),
      total,
      page,
      limit,
    };
  }

  async getPayoutBatch(id: number) {
    const batch = await this.prisma.payoutBatch.findUnique({
      where: { id },
      include: {
        withdrawals: {
          include: { seller: SELLER_SELECT },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!batch) throw new BadRequestException('Không tìm thấy đợt chi');
    const { withdrawals, ...rest } = batch;
    const items = withdrawals.map((w) => ({ ...w, amount: toDong(w.amount) }));
    return {
      ...this.batchOut(rest),
      paidCount: items.filter((w) => w.status === 'PAID').length,
      failedCount: items.filter((w) => w.status === 'FAILED').length,
      items,
    };
  }

  /** File CSV danh sách chuyển khoản của đợt chi (chỉ các lệnh còn chờ chuyển). */
  async exportPayoutBatch(id: number) {
    const batch = await this.getPayoutBatch(id);
    const csv = buildPayoutCsv(
      batch.items.map((w) => ({
        id: w.id,
        shopName: w.seller.shopName ?? w.seller.name,
        bankName: w.bankName,
        bankAccount: w.bankAccount,
        bankHolder: w.bankHolder,
        amount: w.amount,
        status: w.status as WithdrawalStatusName,
      })),
    );
    const rows = batch.items.filter((w) => w.status === 'APPROVED').length;
    return { filename: `dot-chi-${id}.csv`, csv, rows };
  }

  /**
   * Đã chuyển khoản hàng loạt xong: mọi lệnh còn chờ trong đợt chuyển sang Đã chi.
   * Lệnh chuyển lỗi phải được đánh dấu lỗi riêng trước (để trả lại ví) rồi mới hoàn tất đợt.
   */
  async completePayoutBatch(
    id: number,
    dto: CompletePayoutBatchDto,
    adminId: number,
  ) {
    const pending = await this.prisma.withdrawalRequest.findMany({
      where: { payoutBatchId: id, status: 'APPROVED' },
      select: {
        id: true,
        sellerId: true,
        amount: true,
        bankName: true,
        bankAccount: true,
      },
    });
    await this.prisma.$transaction(async (tx) => {
      const exists = await tx.payoutBatch.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!exists) throw new BadRequestException('Không tìm thấy đợt chi');
      if (pending.length) {
        await tx.withdrawalRequest.updateMany({
          where: { id: { in: pending.map((p) => p.id) }, status: 'APPROVED' },
          data: {
            status: 'PAID',
            paidAt: new Date(),
            bankReference: dto.bankReference || null,
          },
        });
      }
      await this.refreshBatch(tx, id);
    });
    this.logger.log(
      `Đợt chi #${id}: ${pending.length} lệnh → PAID bởi admin #${adminId}`,
    );
    for (const w of pending) {
      void this.notificationService.notifyWalletChange(
        w.sellerId,
        {
          title: 'Đã chuyển tiền rút',
          message: `Sàn đã chuyển ${toDong(w.amount).toLocaleString('vi-VN')}đ về ${w.bankName} ${w.bankAccount}${dto.bankReference ? ` (mã GD ${dto.bankReference})` : ''}`,
          referenceId: w.id,
          referenceType: 'WITHDRAWAL',
        },
        { amount: 0 },
      );
    }
    return this.getPayoutBatch(id);
  }

  private async refreshBatch(tx: Prisma.TransactionClient, batchId: number) {
    const items = await tx.withdrawalRequest.findMany({
      where: { payoutBatchId: batchId },
      select: { status: true },
    });
    const status = batchStatusFor(
      items.map((i) => i.status as WithdrawalStatusName),
    );
    await tx.payoutBatch.update({
      where: { id: batchId },
      data: { status, completedAt: status === 'COMPLETED' ? new Date() : null },
    });
  }

  private batchOut<T extends { totalAmount: bigint }>(b: T) {
    return { ...b, totalAmount: toDong(b.totalAmount) };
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
