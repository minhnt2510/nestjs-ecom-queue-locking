import {
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '../../../core/config/config.service.js';
import {
  checkOrderVerifyCode,
  orderVerifyCode,
} from '../../../domain/orders/order-verify.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { JobRunnerService } from '../../../core/jobs/job-runner.service.js';
import { operationMetrics } from '../../../domain/orders/order-sla.js';
import { OrderRepository } from '../../../domain/repositories/order.repository.js';
import { OrderService } from '../../ordering/order/order.service.js';
import { ShipmentService } from '../shipping/shipment.service.js';
import type { BulkOrderActionDto } from './dto/fulfillment.dto.js';
import { lineAmount } from '../../../common/utils/money.js';

const errorText = (err: unknown) => {
  if (err instanceof HttpException) {
    const body = err.getResponse() as { message?: string | string[] } | string;
    const msg = typeof body === 'string' ? body : body.message;
    return Array.isArray(msg) ? msg.join('; ') : (msg ?? err.message);
  }
  return err instanceof Error ? err.message : 'Lỗi không xác định';
};

/**
 * Trung tâm xử lý đơn (GĐ4): thao tác hàng loạt, in nhãn/soạn hàng, tự hủy đơn quá hạn, chỉ số vận hành.
 * Mọi đổi trạng thái đi qua OrderService/ShipmentService như thao tác từng đơn (cùng kiểm quyền, kho, lịch sử).
 */
@Injectable()
export class FulfillmentService implements OnModuleInit {
  private readonly logger = new Logger(FulfillmentService.name);

  constructor(
    private readonly orders: OrderService,
    private readonly orderRepository: OrderRepository,
    private readonly shipments: ShipmentService,
    private readonly jobs: JobRunnerService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private get verifySecret() {
    return this.config.get('JWT_SECRET');
  }

  onModuleInit() {
    this.jobs.registerRecurring(
      'order:auto-cancel-unconfirmed',
      10 * 60_000,
      async () => {
        await this.autoCancelOverdue();
      },
    );
  }

  /** GĐ4.1: chạy tuần tự từng đơn; đơn lỗi ghi lý do, không dừng cả lô. */
  async bulk(dto: BulkOrderActionDto, userId: number, roleName: string) {
    const results: Array<{
      orderId: number;
      ok: boolean;
      status: string | null;
      error: string | null;
    }> = [];
    for (const orderId of dto.orderIds) {
      try {
        let status: string;
        if (dto.action === 'CONFIRM') {
          status = (
            await this.orders.updateStatus(
              orderId,
              { status: 'PENDING_PICKUP', note: 'Xác nhận hàng loạt' },
              userId,
              roleName,
            )
          ).status;
        } else if (dto.action === 'CANCEL') {
          status = (
            await this.orders.updateStatus(
              orderId,
              { status: 'CANCELLED', reason: dto.reason! },
              userId,
              roleName,
            )
          ).status;
        } else {
          status = (await this.shipments.create(orderId, userId, roleName))
            .status;
        }
        results.push({ orderId, ok: true, status, error: null });
      } catch (err) {
        results.push({
          orderId,
          ok: false,
          status: null,
          error: errorText(err),
        });
      }
    }
    const succeeded = results.filter((r) => r.ok).length;
    return {
      action: dto.action,
      succeeded,
      failed: results.length - succeeded,
      results,
    };
  }

  /** GĐ4.2–4.3: thông tin in nhãn + danh sách soạn hàng gộp theo SKU. Đơn không thuộc shop vào `missing`. */
  async print(orderIds: number[], userId: number, roleName: string) {
    const orders: Array<Awaited<ReturnType<OrderService['findOneManage']>>> =
      [];
    const missing: number[] = [];
    for (const id of orderIds) {
      try {
        orders.push(await this.orders.findOneManage(id, userId, roleName));
      } catch {
        missing.push(id);
      }
    }
    const pick = new Map<
      number,
      {
        skuId: number;
        productName: string;
        skuValue: string;
        quantity: number;
        orderIds: number[];
      }
    >();
    for (const o of orders) {
      for (const s of o.snapshots) {
        const row = pick.get(s.skuId) ?? {
          skuId: s.skuId,
          productName: s.productName,
          skuValue: s.skuValue,
          quantity: 0,
          orderIds: [],
        };
        row.quantity += s.quantity;
        if (!row.orderIds.includes(o.id)) row.orderIds.push(o.id);
        pick.set(s.skuId, row);
      }
    }
    // Người gửi (shop) và mã SKU của shop để in nhãn đầy đủ
    const shopIds = [
      ...new Set(
        orders.map((o) => o.createdById).filter((x): x is number => x != null),
      ),
    ];
    const shops = await this.prisma.user.findMany({
      where: { id: { in: shopIds } },
      select: {
        id: true,
        name: true,
        shopName: true,
        phoneNumber: true,
        address: true,
        shopSetting: {
          select: { pickupAddress: true, pickupProvinceCode: true },
        },
      },
    });
    const shopById = new Map(shops.map((s) => [s.id, s]));
    const skuIds = [
      ...new Set(orders.flatMap((o) => o.snapshots.map((s) => s.skuId))),
    ];
    const skus = await this.prisma.sKU.findMany({
      where: { id: { in: skuIds } },
      select: { id: true, sellerSku: true },
    });
    const sellerSkuById = new Map(skus.map((k) => [k.id, k.sellerSku]));
    return {
      orders: orders.map((o) => ({
        id: o.id,
        sender: (() => {
          const s =
            o.createdById != null ? shopById.get(o.createdById) : undefined;
          return {
            shopName: s?.shopName ?? s?.name ?? 'Gian hàng',
            phone: s?.phoneNumber ?? null,
            address: s?.shopSetting?.pickupAddress ?? s?.address ?? null,
            provinceCode: s?.shopSetting?.pickupProvinceCode ?? null,
          };
        })(),
        subtotal: o.snapshots.reduce((sum, s) => sum + lineAmount(s), 0),
        shippingFee: o.shippingFee ?? 0,
        verifyCode: orderVerifyCode(o.id, this.verifySecret),
        status: o.status,
        createdAt: o.createdAt,
        paymentMethod: o.paymentMethod,
        totalAmount: o.totalAmount,
        shippingName: o.shippingName,
        shippingPhone: o.shippingPhone,
        shippingAddress: o.shippingAddress,
        shippingProvinceCode: o.shippingProvinceCode,
        shipment:
          o.shipment && o.shipment.status !== 'CANCELLED'
            ? {
                trackingCode: o.shipment.trackingCode,
                status: o.shipment.status,
                codAmount: o.shipment.codAmount,
                weightGram: o.shipment.weightGram,
                fromProvinceCode: o.shipment.fromProvinceCode,
                toProvinceCode: o.shipment.toProvinceCode,
              }
            : null,
        items: o.snapshots.map((s) => ({
          skuId: s.skuId,
          productName: s.productName,
          skuValue: s.skuValue,
          quantity: s.quantity,
          price: Math.round(s.price),
          sellerSku: sellerSkuById.get(s.skuId) ?? null,
        })),
      })),
      pickList: [...pick.values()].sort(
        (a, b) =>
          a.productName.localeCompare(b.productName, 'vi') ||
          a.skuValue.localeCompare(b.skuValue, 'vi'),
      ),
      missing,
    };
  }

  /**
   * Quét QR trên nhãn: xác minh nhãn do sàn phát hành và đối chiếu với kiện hàng thực nhận.
   * Công khai (người nhận/shipper không cần đăng nhập) nên CHE thông tin cá nhân người nhận.
   */
  async verify(orderId: number, code: string) {
    if (!checkOrderVerifyCode(orderId, code, this.verifySecret)) {
      return { valid: false as const };
    }
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, deletedAt: null },
      select: {
        id: true,
        status: true,
        createdAt: true,
        paymentMethod: true,
        shippingName: true,
        shippingPhone: true,
        shippingProvinceCode: true,
        createdBy: { select: { shopName: true, name: true } },
        snapshots: {
          select: { productName: true, skuValue: true, quantity: true },
        },
        shipment: {
          select: { trackingCode: true, status: true, codAmount: true },
        },
        history: {
          where: { newStatus: 'DELIVERED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
      },
    });
    if (!o) throw new NotFoundException('Không tìm thấy đơn hàng.');
    const mask = (s: string | null) =>
      s
        ? s
            .trim()
            .split(/\s+/)
            .map((w) => w[0] + '*'.repeat(Math.max(1, w.length - 1)))
            .join(' ')
        : null;
    return {
      valid: true as const,
      orderId: o.id,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
      deliveredAt: o.history[0]?.createdAt.toISOString() ?? null,
      paymentMethod: o.paymentMethod,
      shopName: o.createdBy?.shopName ?? o.createdBy?.name ?? null,
      receiverName: mask(o.shippingName),
      receiverPhone: o.shippingPhone
        ? `******${o.shippingPhone.slice(-3)}`
        : null,
      provinceCode: o.shippingProvinceCode,
      trackingCode: o.shipment?.trackingCode ?? null,
      shipmentStatus: o.shipment?.status ?? null,
      items: o.snapshots.map((s) => ({
        productName: s.productName,
        skuValue: s.skuValue,
        quantity: s.quantity,
      })),
      itemCount: o.snapshots.reduce((n, s) => n + s.quantity, 0),
    };
  }

  /** GĐ4.6 */
  async metrics(days: number, userId: number, roleName: string) {
    const since = new Date(Date.now() - days * 86_400_000);
    const [rows, slas] = await Promise.all([
      this.orderRepository.findForMetrics(userId, roleName, since),
      this.orderRepository.slaByShop([userId]),
    ]);
    // Admin xem chỉ số toàn sàn theo hạn mặc định; shop xem theo hạn của chính shop.
    const sla = slas.get(userId)!;
    return { days, ...operationMetrics(rows, sla), sla };
  }

  /** GĐ4.5: job định kỳ — đơn đặt từ mốc áp dụng, quá hạn xác nhận của shop thì tự hủy. */
  async autoCancelOverdue() {
    const overdue = await this.orderRepository.findOverdueUnconfirmed(
      new Date(),
    );
    let cancelled = 0;
    for (const { id, confirmHours } of overdue) {
      try {
        await this.orders.autoCancelUnconfirmed(id, confirmHours);
        cancelled++;
      } catch (err) {
        // Shop vừa xác nhận / người mua vừa hủy cùng lúc: bỏ qua.
        if (!(err instanceof ConflictException))
          this.logger.warn(`Tự hủy đơn #${id} lỗi: ${errorText(err)}`);
      }
    }
    if (cancelled) this.logger.log(`Tự hủy ${cancelled} đơn quá hạn xác nhận`);
    return cancelled;
  }
}
