import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { PLATFORM_PAID_METHODS } from '../../ordering/payment/gateways/vietqr.js';
import {
  PAYMENT_INCLUDE,
  refundSummary,
} from '../../ordering/payment/payment.mapper.js';
import {
  buildReport,
  MAX_ITEMS,
  paymentIssues,
  walletIssues,
  type ReconcileCheck,
} from './reconcile.core.js';
import {
  PAYOUT_OVERDUE_DAYS,
  withdrawalLedgerIssues,
  type WithdrawalStatusName,
} from './payout.core.js';

/** Đơn đã giao quá ngần này phút mà ví chưa có doanh thu mới tính là lệch (job ghi bù chạy 5 phút/lần). */
const REVENUE_GRACE_MINUTES = 15;
/** Khoản hoàn COD shop chưa chuyển quá ngần này ngày thì nhắc admin. */
const COD_REFUND_OVERDUE_DAYS = 3;

/**
 * Trang đối soát của admin: chạy các phép kiểm chỉ đọc trên ví, doanh thu, thanh toán VNPAY và hoàn tiền.
 * Không sửa dữ liệu. Lệch số liệu (ERROR) cần điều tra; việc chờ xử lý (TODO) có đường dẫn tới trang xử lý.
 */
@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async report() {
    const checks = await Promise.all([
      this.wallets(),
      this.duplicateRevenue(),
      this.overRefund(),
      this.missingRevenue(),
      this.vnpayPayments(),
      this.pendingVnpayRefunds(),
      this.overdueCodRefunds(),
      this.withdrawalLedger(),
      this.overduePayouts(),
    ]);
    return buildReport(checks);
  }

  private async wallets(): Promise<ReconcileCheck> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: number;
        userId: number;
        shopName: string | null;
        balance: string;
        sum: string;
        last: string | null;
      }>
    >`
      SELECT w.id, w."userId", s.name AS "shopName", w.balance::text AS balance,
             COALESCE(SUM(t.amount), 0)::text AS sum,
             (SELECT t2."balanceAfter"::text FROM "WalletTransaction" t2 WHERE t2."walletId" = w.id ORDER BY t2."createdAt" DESC, t2.id DESC LIMIT 1) AS last
        FROM "Wallet" w
        LEFT JOIN "Shop" s ON s."sellerId" = w."userId"
        LEFT JOIN "WalletTransaction" t ON t."walletId" = w.id
       GROUP BY w.id, s.name
       ORDER BY w.id`;
    const bad = rows
      .map((w) => ({ w, issues: walletIssues(w) }))
      .filter((x) => x.issues.length);
    return {
      key: 'wallet-balance',
      title: 'Số dư ví shop',
      description: `Số dư mỗi ví phải bằng tổng các bút toán và bằng số dư sau bút toán mới nhất. Đã kiểm ${rows.length} ví.`,
      severity: 'ERROR',
      count: bad.length,
      amount: null,
      items: bad.slice(0, MAX_ITEMS).map(({ w, issues }) => ({
        label: `Ví #${w.id} · ${w.shopName ?? `shop #${w.userId}`}`,
        detail: issues.join('; '),
        link: w.shopName
          ? `/admin/shops?q=${encodeURIComponent(w.shopName)}`
          : null,
      })),
    };
  }

  private async duplicateRevenue(): Promise<ReconcileCheck> {
    const rows = await this.prisma.$queryRaw<
      Array<{ walletId: number; orderId: number; n: number }>
    >`
      SELECT "walletId", "refId" AS "orderId", COUNT(*)::int AS n FROM "WalletTransaction"
       WHERE type = 'REVENUE' AND "refType" = 'ORDER'
       GROUP BY 1, 2 HAVING COUNT(*) > 1
       ORDER BY 2 DESC`;
    return {
      key: 'duplicate-revenue',
      title: 'Doanh thu ghi trùng',
      description: 'Mỗi đơn chỉ được ghi doanh thu vào ví shop một lần.',
      severity: 'ERROR',
      count: rows.length,
      amount: null,
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: `Đơn #${r.orderId}`,
        detail: `${r.n} bút toán doanh thu trong ví #${r.walletId}`,
        link: `/admin/orders?order=${r.orderId}`,
      })),
    };
  }

  private async overRefund(): Promise<ReconcileCheck> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        walletId: number;
        orderId: number;
        revenue: string;
        deducted: string;
      }>
    >`
      WITH rev AS (
        SELECT "walletId", "refId" AS order_id, SUM(amount) AS revenue FROM "WalletTransaction"
         WHERE type = 'REVENUE' AND "refType" = 'ORDER' GROUP BY 1, 2),
      ded AS (
        SELECT t."walletId", COALESCE(r."orderId", t."refId") AS order_id, -SUM(t.amount) AS deducted
          FROM "WalletTransaction" t LEFT JOIN "ReturnRequest" r ON t."refType" = 'RETURN' AND r.id = t."refId"
         WHERE t.type = 'REFUND' GROUP BY 1, 2)
      SELECT rev."walletId", rev.order_id AS "orderId", rev.revenue::text AS revenue, ded.deducted::text AS deducted
        FROM rev JOIN ded USING ("walletId", order_id) WHERE ded.deducted > rev.revenue`;
    return {
      key: 'over-refund',
      title: 'Trừ hoàn vượt doanh thu',
      description:
        'Phần trừ ví shop do hoàn tiền không được vượt doanh thu đã ghi của đơn.',
      severity: 'ERROR',
      count: rows.length,
      amount: null,
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: `Đơn #${r.orderId}`,
        detail: `đã trừ ${Number(r.deducted).toLocaleString('vi-VN')}đ > doanh thu ${Number(r.revenue).toLocaleString('vi-VN')}đ (ví #${r.walletId})`,
        link: `/admin/orders?order=${r.orderId}`,
      })),
    };
  }

  private async missingRevenue(): Promise<ReconcileCheck> {
    const before = new Date(Date.now() - REVENUE_GRACE_MINUTES * 60_000);
    const rows = await this.prisma.$queryRaw<
      Array<{ id: number; total: number; deliveredAt: Date }>
    >`
      SELECT o.id, o.total, MAX(h."createdAt") AS "deliveredAt"
        FROM "Order" o
        JOIN "OrderHistory" h ON h."orderId" = o.id AND h.status = 'DELIVERED'
       WHERE o.status = 'DELIVERED'
         AND NOT EXISTS (
           SELECT 1 FROM "WalletTransaction" t WHERE t.type = 'REVENUE' AND t."refType" = 'ORDER' AND t."refId" = o.id)
       GROUP BY o.id
      HAVING MAX(h."createdAt") < ${before}
       ORDER BY o.id DESC`;
    return {
      key: 'missing-revenue',
      title: 'Đơn đã giao chưa ghi doanh thu',
      description: `Đơn đã giao quá ${REVENUE_GRACE_MINUTES} phút mà ví shop chưa có doanh thu. Job ghi bù chạy 5 phút/lần, còn sót nghĩa là ghi bù đang lỗi.`,
      severity: 'ERROR',
      count: rows.length,
      amount: rows.reduce((s, r) => s + r.total, 0),
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: `Đơn #${r.id}`,
        detail: `${r.total.toLocaleString('vi-VN')}đ, giao lúc ${new Date(r.deliveredAt).toLocaleString('vi-VN')}`,
        link: `/admin/orders?order=${r.id}`,
      })),
    };
  }

  private async vnpayPayments(): Promise<ReconcileCheck> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: number;
        status: string;
        amount: number;
        receivedAmount: number | null;
        ordersTotal: number;
        orderCount: number;
      }>
    >`
      SELECT p.id, p.status::text AS status, p.amount, NULL::int AS "receivedAmount",
             COALESCE(SUM(o.total), 0)::int AS "ordersTotal", COUNT(o.id)::int AS "orderCount"
        FROM "PaymentIntent" p
        LEFT JOIN "Order" o ON o."paymentIntentId" = p.id
       WHERE p.status IN ('PAID', 'REFUND_REQUIRED', 'REFUNDED')
       GROUP BY p.id
       ORDER BY p.id DESC`;
    const bad = rows
      .map((p) => ({ p, issues: paymentIssues(p) }))
      .filter((x) => x.issues.length);
    return {
      key: 'vnpay-amount',
      title: 'Số tiền giao dịch VNPAY',
      description: `Tiền VNPAY báo nhận, số tiền giao dịch và tổng các đơn tách theo shop phải bằng nhau. Đã kiểm ${rows.length} giao dịch đã nhận tiền.`,
      severity: 'ERROR',
      count: bad.length,
      amount: null,
      items: bad.slice(0, MAX_ITEMS).map(({ p, issues }) => ({
        label: `Giao dịch #${p.id}`,
        detail: issues.join('; '),
        link: `/admin/payments`,
      })),
    };
  }

  /** Khoản hoàn còn chờ chuyển: trả hàng đã duyệt hoàn chưa có mã CK, và giao dịch cần hoàn do hủy đơn. */
  private async pendingRefunds(platform: boolean, before?: Date) {
    const methods = [...PLATFORM_PAID_METHODS];
    const returns = await this.prisma.returnRequest.findMany({
      where: {
        status: 'REFUNDED',
        refundRef: null,
        refundAmount: { gt: 0 },
        ...(before ? { updatedAt: { lt: before } } : {}),
        order: {
          paymentMethod: platform ? { in: methods } : { notIn: methods },
        },
      },
      select: { id: true, orderId: true, refundAmount: true, updatedAt: true },
      orderBy: { updatedAt: 'asc' },
    });
    const rows: Array<{
      orderId: number | null;
      returnId: number | null;
      amount: number;
      createdAt: Date;
    }> = returns.map((r) => ({
      orderId: r.orderId,
      returnId: r.id,
      amount: r.refundAmount,
      createdAt: r.updatedAt,
    }));
    if (platform) {
      const intents = await this.prisma.paymentIntent.findMany({
        where: { status: 'REFUND_REQUIRED' },
        include: PAYMENT_INCLUDE,
        orderBy: { updatedAt: 'asc' },
      });
      for (const p of intents) {
        const sum = refundSummary(p);
        rows.push({
          orderId: sum.refundOrderIds[0] ?? null,
          returnId: null,
          amount: sum.refundAmount,
          createdAt: p.updatedAt,
        });
      }
      rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    }
    return rows;
  }

  private async pendingVnpayRefunds(): Promise<ReconcileCheck> {
    const rows = await this.pendingRefunds(true);
    return {
      key: 'vnpay-refund-pending',
      title: 'Hoàn tiền VNPAY / VietQR chờ sàn chuyển',
      description:
        'Đơn thanh toán trực tuyến bị hủy/trả: sàn hoàn qua cổng VNPAY hoặc chuyển khoản lại cho người mua (VietQR) rồi đánh dấu đã hoàn. Cũ nhất xếp trước.',
      severity: 'TODO',
      count: rows.length,
      amount: rows.reduce((s, r) => s + r.amount, 0),
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: r.returnId
          ? `Trả hàng #${r.returnId} · đơn #${r.orderId}`
          : r.orderId
            ? `Đơn #${r.orderId}`
            : 'Giao dịch không có đơn',
        detail: `${r.amount.toLocaleString('vi-VN')}đ, chờ từ ${r.createdAt.toLocaleString('vi-VN')}`,
        link: r.returnId ? `/admin/returns/${r.returnId}` : '/admin/payments',
      })),
    };
  }

  private async overdueCodRefunds(): Promise<ReconcileCheck> {
    const before = new Date(Date.now() - COD_REFUND_OVERDUE_DAYS * 86_400_000);
    const rows = await this.pendingRefunds(false, before);
    return {
      key: 'cod-refund-overdue',
      title: `Hoàn tiền COD shop chưa chuyển quá ${COD_REFUND_OVERDUE_DAYS} ngày`,
      description:
        'Đơn COD trả hàng: shop tự chuyển khoản cho người mua. Quá hạn thì sàn nên nhắc shop.',
      severity: 'TODO',
      count: rows.length,
      amount: rows.reduce((s, r) => s + r.amount, 0),
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: `Trả hàng #${r.returnId} · đơn #${r.orderId}`,
        detail: `${r.amount.toLocaleString('vi-VN')}đ, chờ từ ${r.createdAt.toLocaleString('vi-VN')}`,
        link: r.returnId ? `/admin/returns/${r.returnId}` : null,
      })),
    };
  }

  private async withdrawalLedger(): Promise<ReconcileCheck> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: number;
        status: string;
        amount: string;
        shopName: string | null;
        debited: string;
        debitCount: number;
        reversed: string;
        reversalCount: number;
      }>
    >`
      SELECT w.id, w.status::text AS status, w.amount::text AS amount, s.name AS "shopName",
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'WITHDRAW'), 0)::text AS debited,
             COUNT(t.id) FILTER (WHERE t.type = 'WITHDRAW')::int AS "debitCount",
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'WITHDRAW_REVERSAL'), 0)::text AS reversed,
             COUNT(t.id) FILTER (WHERE t.type = 'WITHDRAW_REVERSAL')::int AS "reversalCount"
        FROM "WithdrawalRequest" w
        LEFT JOIN "Shop" s ON s."sellerId" = w."sellerId"
        LEFT JOIN "WalletTransaction" t ON t."refType" = 'WITHDRAWAL' AND t."refId" = w.id
       GROUP BY w.id, s.name
       ORDER BY w.id DESC`;
    const bad = rows
      .map((r) => ({
        r,
        issues: withdrawalLedgerIssues({
          id: r.id,
          status: r.status as WithdrawalStatusName,
          amount: Number(r.amount),
          debited: Number(r.debited),
          debitCount: r.debitCount,
          reversed: Number(r.reversed),
          reversalCount: r.reversalCount,
        }),
      }))
      .filter((x) => x.issues.length);
    return {
      key: 'withdrawal-ledger',
      title: 'Lệnh rút và sổ ví',
      description: `Lệnh đã duyệt/đã chi phải trừ ví đúng một lần; chi lỗi phải được trả lại ví đúng một lần. Đã kiểm ${rows.length} lệnh rút.`,
      severity: 'ERROR',
      count: bad.length,
      amount: null,
      items: bad.slice(0, MAX_ITEMS).map(({ r, issues }) => ({
        label: `Lệnh rút #${r.id} · ${r.shopName ?? 'shop'}`,
        detail: `${r.status}: ${issues.join('; ')}`,
        link: '/admin/withdrawals',
      })),
    };
  }

  private async overduePayouts(): Promise<ReconcileCheck> {
    const before = new Date(Date.now() - PAYOUT_OVERDUE_DAYS * 86_400_000);
    const rows = await this.prisma.withdrawalRequest.findMany({
      where: { status: 'APPROVED', updatedAt: { lt: before } },
      select: {
        id: true,
        amount: true,
        updatedAt: true,
        seller: { select: { shop: { select: { name: true } }, name: true } },
      },
      orderBy: { updatedAt: 'asc' },
    });
    return {
      key: 'payout-overdue',
      title: `Lệnh rút đã duyệt chưa chuyển tiền quá ${PAYOUT_OVERDUE_DAYS} ngày`,
      description:
        'Tiền đã trừ khỏi ví shop nhưng sàn chưa đánh dấu đã chuyển. Chuyển khoản rồi đánh dấu đã chuyển, hoặc đánh dấu lỗi để trả lại ví.',
      severity: 'TODO',
      count: rows.length,
      amount: rows.reduce((s, r) => s + Number(r.amount), 0),
      items: rows.slice(0, MAX_ITEMS).map((r) => ({
        label: `Lệnh rút #${r.id} · ${r.seller.shop?.name ?? r.seller.name}`,
        detail: `${Number(r.amount).toLocaleString('vi-VN')}đ, duyệt lúc ${r.updatedAt.toLocaleString('vi-VN')}`,
        link: '/admin/withdrawals',
      })),
    };
  }
}
