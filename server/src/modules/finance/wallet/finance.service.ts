import { BadRequestException, Injectable } from '@nestjs/common';
import { WalletRepository } from '../../../domain/repositories/wallet.repository.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { toDong } from '../../../common/utils/money.js';
import { PayoutAccountDto } from './dto/finance.dto.js';
import {
  MIN_WITHDRAWAL,
  normalizeAccountNumber,
  normalizeHolderName,
} from './payout.core.js';
import { WalletRevenueService } from './wallet-revenue.service.js';

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepository: WalletRepository,
    private readonly revenue: WalletRevenueService,
  ) {}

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
        where: { sellerId: userId, status: 'APPROVED' },
        _sum: { amount: true },
      }),
      this.revenue.heldRevenue(userId, wallet.id),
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

  /** Tài khoản nhận tiền lưu trong cấu hình shop (Shop.payout*). */
  async getPayoutAccount(userId: number) {
    const s = await this.prisma.shop.findUnique({
      where: { sellerId: userId },
      select: {
        payoutBank: true,
        payoutAccount: true,
        payoutHolder: true,
        updatedAt: true,
      },
    });
    const account =
      s?.payoutBank && s.payoutAccount && s.payoutHolder
        ? {
            bankName: s.payoutBank,
            accountNumber: s.payoutAccount,
            accountHolder: s.payoutHolder,
            updatedAt: s.updatedAt,
          }
        : null;
    return { account };
  }

  async savePayoutAccount(userId: number, dto: PayoutAccountDto) {
    const accountNumber = normalizeAccountNumber(dto.accountNumber);
    if (!accountNumber)
      throw new BadRequestException('Số tài khoản phải gồm 6–19 chữ số.');
    const accountHolder = normalizeHolderName(dto.accountHolder);
    if (accountHolder.length < 2)
      throw new BadRequestException('Tên chủ tài khoản không hợp lệ.');
    // Shop luôn có sẵn (tạo lúc đăng ký bán hàng).
    await this.prisma.shop.update({
      where: { sellerId: userId },
      data: {
        payoutBank: dto.bankName.trim(),
        payoutAccount: accountNumber,
        payoutHolder: accountHolder,
      },
    });
    return this.getPayoutAccount(userId);
  }

  // ───────────────────────── Chi trả (admin) ─────────────────────────
}
