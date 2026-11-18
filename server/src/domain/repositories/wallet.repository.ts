import { Injectable } from '@nestjs/common';
import {
  Prisma,
  WalletTransactionType,
  WithdrawalStatus,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { toDong } from '../../common/utils/money.js';

type Db = PrismaService | Prisma.TransactionClient;

/** Cột tiền của ví lưu BIGINT; ra khỏi repository luôn là number (đồng). */
const walletOut = <T extends { balance: bigint }>(
  w: T,
): Omit<T, 'balance'> & { balance: number } => ({
  ...w,
  balance: toDong(w.balance),
});
const txOut = <T extends { amount: bigint; balanceAfter: bigint }>(
  t: T,
): Omit<T, 'amount' | 'balanceAfter'> & {
  amount: number;
  balanceAfter: number;
} => ({ ...t, amount: toDong(t.amount), balanceAfter: toDong(t.balanceAfter) });
type SellerRef = { shop?: { name: string } | null } & Record<string, unknown>;
const withdrawalOut = <T extends { amount: bigint; seller?: SellerRef }>(
  w: T,
): Omit<T, 'amount'> & { amount: number } => ({
  ...w,
  amount: toDong(w.amount),
  // Tên shop nằm ở bảng Shop: trả phẳng `seller.shopName` như API cũ
  ...(w.seller
    ? { seller: { ...w.seller, shopName: w.seller.shop?.name ?? null } }
    : {}),
});

@Injectable()
export class WalletRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreate(userId: number, db: Db = this.prisma) {
    return walletOut(
      await db.wallet.upsert({
        where: { userId },
        update: {},
        create: { userId },
      }),
    );
  }

  /**
   * Lấy ví và khóa dòng ví (SELECT ... FOR UPDATE) tới hết transaction,
   * để cộng doanh thu, duyệt rút và tạo yêu cầu rút không ghi đè số dư của nhau.
   */
  async lockForUpdate(userId: number, tx: Prisma.TransactionClient) {
    const wallet = await this.getOrCreate(userId, tx);
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE id = ${wallet.id} FOR UPDATE`;
    return walletOut(
      await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } }),
    );
  }

  /** Tổng tiền đang chờ duyệt rút — phần này không còn khả dụng để rút tiếp. */
  async pendingWithdrawalSum(walletId: number, db: Db = this.prisma) {
    // Lệnh rút gắn với seller (chủ ví), không gắn trực tiếp với ví.
    const agg = await db.withdrawalRequest.aggregate({
      where: { status: 'PENDING', seller: { wallet: { id: walletId } } },
      _sum: { amount: true },
    });
    return toDong(agg._sum.amount);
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
    return { rows: rows.map(txOut), total };
  }

  async sumAmount(walletId: number, type: WalletTransactionType) {
    const agg = await this.prisma.walletTransaction.aggregate({
      where: { walletId, type },
      _sum: { amount: true },
    });
    return toDong(agg._sum.amount);
  }

  /**
   * Phần doanh thu của một đơn còn nằm trong ví shop: doanh thu đã ghi (REVENUE) trừ các lần đã hoàn
   * (hoàn cả đơn theo ORDER và hoàn từng yêu cầu trả hàng theo RETURN). Không bao giờ trừ quá số này.
   */
  async orderRevenueRemaining(
    walletId: number,
    orderId: number,
    db: Db = this.prisma,
  ) {
    const returns = await db.returnRequest.findMany({
      where: { orderId },
      select: { id: true },
    });
    const agg = await db.walletTransaction.aggregate({
      where: {
        walletId,
        OR: [
          {
            refType: 'ORDER',
            refId: orderId,
            type: { in: ['REVENUE', 'REFUND'] },
          },
          ...(returns.length
            ? [
                {
                  refType: 'RETURN',
                  refId: { in: returns.map((r) => r.id) },
                  type: 'REFUND' as const,
                },
              ]
            : []),
        ],
      },
      _sum: { amount: true },
    });
    return Math.max(0, toDong(agg._sum.amount));
  }

  async createWithdrawal(
    data: {
      sellerId: number;
      amount: number;
      bankName: string;
      bankAccount: string;
      bankHolder: string;
    },
    db: Db = this.prisma,
  ) {
    return withdrawalOut(await db.withdrawalRequest.create({ data }));
  }

  async findWithdrawalById(id: number) {
    const w = await this.prisma.withdrawalRequest.findUnique({
      where: { id },
      include: {
        seller: {
          select: { id: true, name: true, shop: { select: { name: true } } },
        },
      },
    });
    return w ? withdrawalOut(w) : null;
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
        include: {
          seller: {
            select: { id: true, name: true, shop: { select: { name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);
    return { rows: rows.map(withdrawalOut), total };
  }
}
