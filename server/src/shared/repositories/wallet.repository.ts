import { Injectable } from '@nestjs/common';
import { Prisma, WalletTransactionType, WithdrawalStatus } from '../../../generated/prisma/client.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

type Db = PrismaService | Prisma.TransactionClient;

@Injectable()
export class WalletRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  async getOrCreate(userId: number, db: Db = this.prisma) {
    return db.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  /**
   * Lấy ví và khóa dòng ví (SELECT ... FOR UPDATE) tới hết transaction,
   * để cộng doanh thu, duyệt rút và tạo yêu cầu rút không ghi đè số dư của nhau.
   */
  async lockForUpdate(userId: number, tx: Prisma.TransactionClient) {
    const wallet = await this.getOrCreate(userId, tx);
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE`;
    return tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
  }

  /** Tổng tiền đang chờ duyệt rút — phần này không còn khả dụng để rút tiếp. */
  async pendingWithdrawalSum(walletId: number, db: Db = this.prisma) {
    const agg = await db.withdrawalRequest.aggregate({
      where: { walletId, status: 'PENDING' },
      _sum: { amount: true },
    });
    return agg._sum.amount ?? 0;
  }

  async transactions(walletId: number, page: number, limit: number) {
    const where: Prisma.WalletTransactionWhereInput = { walletId };
    const [rows, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { rows, total };
  }

  async sumAmount(walletId: number, type: WalletTransactionType) {
    const agg = await this.prisma.walletTransaction.aggregate({
      where: { walletId, type },
      _sum: { amount: true },
    });
    return agg._sum.amount ?? 0;
  }

  async createWithdrawal(data: {
    walletId: number;
    sellerId: number;
    amount: number;
    bankName: string;
    bankAccount: string;
    bankHolder: string;
  }, db: Db = this.prisma) {
    return db.withdrawalRequest.create({ data });
  }

  async findWithdrawalById(id: number) {
    return this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: { seller: { select: { id: true, name: true, shopName: true } } },
    });
  }

  async listWithdrawals(params: {
    sellerId?: number;
    status?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.WithdrawalRequestWhereInput = {
      ...(params.sellerId ? { sellerId: params.sellerId } : {}),
      ...(params.status ? { status: params.status as WithdrawalStatus } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where,
        include: { seller: { select: { id: true, name: true, shopName: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);
    return { rows, total };
  }
}
