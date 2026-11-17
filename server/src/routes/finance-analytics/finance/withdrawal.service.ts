import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { WalletRepository } from '../../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { toDong } from '../../../shared/utils/money.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  CreateWithdrawalDto,
  MarkPayoutDto,
  ReviewWithdrawalDto,
} from './dto/finance.dto.js';
import {
  approvalError,
  normalizeAccountNumber,
  normalizeHolderName,
  withdrawalRequestError,
} from './payout.core.js';
import { FinanceService } from './finance.service.js';
import { WalletRevenueService } from './wallet-revenue.service.js';

/** Lệnh rút tiền: shop tạo, sàn duyệt/từ chối và đánh dấu đã chuyển. */
@Injectable()
export class WithdrawalService {
  private readonly logger = new Logger(WithdrawalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepository: WalletRepository,
    private readonly messageService: MessageService,
    private readonly notificationService: NotificationService,
    private readonly finance: FinanceService,
    private readonly revenue: WalletRevenueService,
  ) {}

  async createWithdrawal(userId: number, dto: CreateWithdrawalDto) {
    const bank = await this.withdrawalBank(userId, dto);
    // Khóa ví để hai yêu cầu đồng thời không cùng vượt qua kiểm tra số dư (Đ1.7).
    return this.prisma.$transaction(async (tx) => {
      const wallet = await this.walletRepository.lockForUpdate(userId, tx);
      const pending = await this.walletRepository.pendingWithdrawalSum(
        wallet.id,
        tx,
      );
      const { held } = await this.revenue.heldRevenue(userId, wallet.id, tx);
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
    const { account: saved } = await this.finance.getPayoutAccount(userId);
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
        const { held } = await this.revenue.heldRevenue(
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
}
