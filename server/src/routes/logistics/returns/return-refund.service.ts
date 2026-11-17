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
import { WalletRepository } from '../../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { sellerNet } from '../../../shared/utils/money.js';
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
      shopId: number;
      status: string;
      refundAmount: number;
    },
    actorId: number,
  ): Promise<WalletDeduction | null> {
    let deduction: WalletDeduction | null = null;
    const order = await tx.order.findUniqueOrThrow({
      where: { id: r.orderId },
      select: { paymentMethod: true },
    });
    await tx.refundRecord.create({
      data: {
        orderId: r.orderId,
        returnId: r.id,
        amount: r.refundAmount,
        // COD: shop chuyển trả người mua; VNPAY: chờ hoàn qua cổng (đối soát ở màn tài chính)
        method: isPlatformPaid(order.paymentMethod)
          ? order.paymentMethod
          : 'COD_TRANSFER',
        status: 'PENDING',
        note: `Hoàn trả hàng một phần #${r.id}`,
        createdById: actorId,
      },
    });
    // Trừ phần shop đã thực nhận của khoản hoàn (khoản hoàn − phí sàn tương ứng), idempotent theo yêu cầu trả,
    // và không bao giờ trừ quá phần doanh thu của đơn còn trong ví.
    const wallet = await this.wallets.lockForUpdate(r.shopId, tx);
    const exists = await tx.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        referenceType: 'RETURN',
        referenceId: r.id,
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
            referenceType: 'RETURN',
            referenceId: r.id,
            note: `Hoàn trả hàng #${r.id} của đơn #${r.orderId}`,
          },
        });
        deduction = {
          shopId: r.shopId,
          orderId: r.orderId,
          returnId: r.id,
          amount: net,
          balanceAfter,
        };
      }
    }
    const set = await tx.returnRequest.updateMany({
      where: { id: r.id, status: 'RECEIVED' },
      data: { status: 'REFUNDED', refundedAt: new Date() },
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
      shopId: number;
      status: ReturnStatus;
      refundAmount: number;
    },
    actorId: number,
    data: Prisma.ReturnRequestUpdateManyMutationInput,
  ) {
    if (!canMove(r.status, 'APPROVED'))
      throw new BadRequestException(
        `Không chuyển được yêu cầu từ ${r.status} sang hoàn tiền.`,
      );
    const now = new Date();
    const deduction = await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({
        where: { id: r.id, status: r.status },
        data: { ...data, status: 'RECEIVED', approvedAt: now, receivedAt: now },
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
   * Đánh dấu một khoản hoàn đã chuyển cho người mua, kèm mã giao dịch để đối soát.
   * COD: shop tự chuyển khoản nên shop đánh dấu. VNPAY: sàn hoàn qua cổng nên sàn (admin) đánh dấu.
   * Chỉ chuyển PENDING → COMPLETED một lần (cập nhật có điều kiện), không đụng tới ví vì ví đã trừ khi nhận hàng.
   */
  async markRefundPaid(
    id: number,
    refundId: number,
    by: { kind: 'SHOP'; shopId: number } | { kind: 'ADMIN' },
    actorId: number,
    reference: string,
    note?: string,
  ) {
    const r = await this.support.mustGet(
      id,
      by.kind === 'SHOP' ? { shopId: by.shopId } : {},
    );
    const refund = r.refunds.find((x) => x.id === refundId);
    if (!refund)
      throw new NotFoundException('Không tìm thấy khoản hoàn của yêu cầu này.');
    // COD: shop chuyển khoản hoàn. VNPAY/VietQR: tiền nằm ở tài khoản sàn nên sàn hoàn.
    const platform = isPlatformPaid(refund.method);
    if ((by.kind === 'SHOP') === platform) {
      throw new BadRequestException(
        platform
          ? 'Đơn thanh toán trực tuyến (VNPAY/VietQR) do sàn hoàn tiền, shop không đánh dấu được.'
          : 'Đơn COD do shop chuyển khoản hoàn, sàn không đánh dấu thay.',
      );
    }
    if (refund.status !== 'PENDING')
      throw new ConflictException(
        'Khoản hoàn này đã được đánh dấu chuyển tiền.',
      );
    const ref = reference.trim();
    const set = await this.prisma.refundRecord.updateMany({
      where: { id: refundId, returnId: id, status: 'PENDING' },
      data: {
        status: 'COMPLETED',
        reference: ref,
        paidAt: new Date(),
        paidById: actorId,
        ...(note?.trim()
          ? {
              note: `${refund.note ?? ''}${refund.note ? ' · ' : ''}${note.trim()}`,
            }
          : {}),
      },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Khoản hoàn vừa được cập nhật, vui lòng tải lại.',
      );
    const who = by.kind === 'SHOP' ? 'Shop' : 'Sàn';
    await this.support.notifyBuyer(
      r.buyerId,
      'Đã chuyển tiền hoàn',
      `Yêu cầu #${r.id}: ${who} đã chuyển ${refund.amount.toLocaleString('vi-VN')}đ cho bạn, mã giao dịch ${ref}.`,
      r.id,
    );
    if (by.kind === 'ADMIN')
      await this.support.notifyShop(
        r.shopId,
        'Sàn đã hoàn tiền cho người mua',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${refund.amount.toLocaleString('vi-VN')}đ, mã ${ref}.`,
        r.id,
      );
    return this.support.withDetail(id);
  }
}
