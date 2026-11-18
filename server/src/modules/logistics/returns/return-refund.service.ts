import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  Prisma,
  ReturnStatus,
} from '../../../../generated/prisma/client.js';
import { WalletRepository } from '../../../domain/repositories/wallet.repository.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { sellerNet } from '../../../common/utils/money.js';
import { isPlatformPaid } from '../../ordering/payment/gateways/vietqr.js';
import { canMove } from './returns.core.js';
import { ReturnsSupportService } from './returns-support.service.js';
import { Tx, WalletDeduction } from './returns.types.js';

/** Hoàn tiền cho yêu cầu trả hàng: trừ ví shop, ghi khoản hoàn, đánh dấu đã chuyển. */
@Injectable()
export class ReturnRefundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallets: WalletRepository,
    private readonly support: ReturnsSupportService,
  ) {}

  /** Trả về số tiền đã trừ ví shop (nếu có) để báo biến động số dư sau khi commit (UC36). */
  async refund(
    tx: Tx,
    r: {
      id: number;
      orderId: number;
      sellerId: number;
      status: string;
      refundAmount: number;
    },
    _actorId: number,
  ): Promise<WalletDeduction | null> {
    let deduction: WalletDeduction | null = null;
    // Trừ phần shop đã thực nhận của khoản hoàn (khoản hoàn − phí sàn tương ứng), idempotent theo yêu cầu trả,
    // và không bao giờ trừ quá phần doanh thu của đơn còn trong ví.
    const wallet = await this.wallets.lockForUpdate(r.sellerId, tx);
    const exists = await tx.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        refType: 'RETURN',
        refId: r.id,
      },
    });
    if (!exists) {
      const remaining = await this.wallets.orderRevenueRemaining(
        wallet.id,
        r.orderId,
        tx,
      );
      const net = Math.min(sellerNet(r.refundAmount), remaining);
      if (net > 0) {
        const balanceAfter = wallet.balance - net;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'REFUND',
            amount: -net,
            balanceAfter,
            refType: 'RETURN',
            refId: r.id,
          },
        });
        deduction = {
          sellerId: r.sellerId,
          orderId: r.orderId,
          returnId: r.id,
          amount: net,
          balanceAfter,
        };
      }
    }
    const set = await tx.returnRequest.updateMany({
      where: { id: r.id, status: 'RECEIVED' },
      // Đã ghi hoàn (trừ ví shop); refundRef/refundedAt điền khi tiền thực sự chuyển cho người mua.
      data: { status: 'REFUNDED' },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
      );
    return deduction;
  }

  /**
   * Hoàn tiền không cần gửi trả (chưa nhận được hàng): chuyển thẳng sang RECEIVED rồi ghi hoàn như luồng
   * nhận hàng, trong một transaction, cập nhật có điều kiện theo trạng thái hiện tại. Không nhập kho.
   */
  async refundWithoutReturn(
    r: {
      id: number;
      orderId: number;
      sellerId: number;
      status: ReturnStatus;
      refundAmount: number;
    },
    actorId: number,
    data: Prisma.ReturnRequestUpdateManyMutationInput = {},
  ) {
    if (!canMove(r.status, 'APPROVED'))
      throw new BadRequestException(
        `Không chuyển được yêu cầu từ ${r.status} sang hoàn tiền.`,
      );
    const deduction = await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({
        where: { id: r.id, status: r.status },
        data: { ...data, status: 'RECEIVED' },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
        );
      return this.refund(tx, { ...r, status: 'RECEIVED' }, actorId);
    });
    this.support.notifyWalletDeduction(deduction);
  }

  /**
   * Đánh dấu khoản hoàn của yêu cầu đã chuyển cho người mua, kèm mã giao dịch để đối soát.
   * COD: shop tự chuyển khoản nên shop đánh dấu. VNPAY/VietQR: sàn hoàn qua cổng nên sàn (admin) đánh dấu.
   * Chỉ đánh dấu một lần (cập nhật có điều kiện refundRef IS NULL), không đụng tới ví vì ví đã trừ khi nhận hàng.
   * `_refundId` giữ cho tương thích API cũ (mỗi yêu cầu chỉ còn một khoản hoàn).
   */
  async markRefundPaid(
    id: number,
    _refundId: number,
    by: { kind: 'SHOP'; shopId: number } | { kind: 'ADMIN' },
    _actorId: number,
    reference: string,
    _note?: string,
  ) {
    const r = await this.support.mustGet(
      id,
      by.kind === 'SHOP' ? { sellerId: by.shopId } : {},
    );
    if (r.status !== 'REFUNDED')
      throw new NotFoundException('Yêu cầu này chưa có khoản hoàn.');
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: r.orderId },
      select: { paymentMethod: true },
    });
    const platform = isPlatformPaid(order.paymentMethod);
    if ((by.kind === 'SHOP') === platform) {
      throw new BadRequestException(
        platform
          ? 'Đơn thanh toán trực tuyến (VNPAY/VietQR) do sàn hoàn tiền, shop không đánh dấu được.'
          : 'Đơn COD do shop chuyển khoản hoàn, sàn không đánh dấu thay.',
      );
    }
    const ref = reference.trim();
    const set = await this.prisma.returnRequest.updateMany({
      where: { id, status: 'REFUNDED', refundRef: null },
      data: { refundRef: ref, refundedAt: new Date() },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Khoản hoàn này đã được đánh dấu chuyển tiền.',
      );
    const who = by.kind === 'SHOP' ? 'Shop' : 'Sàn';
    await this.support.notifyBuyer(
      r.buyerId,
      'Đã chuyển tiền hoàn',
      `Yêu cầu #${r.id}: ${who} đã chuyển ${r.refundAmount.toLocaleString('vi-VN')}đ cho bạn, mã giao dịch ${ref}.`,
      r.id,
    );
    if (by.kind === 'ADMIN')
      await this.support.notifyShop(
        r.sellerId,
        'Sàn đã hoàn tiền cho người mua',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${r.refundAmount.toLocaleString('vi-VN')}đ, mã ${ref}.`,
        r.id,
      );
    return this.support.withDetail(id);
  }
}
