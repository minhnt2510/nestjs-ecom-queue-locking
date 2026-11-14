import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  OrderStatus,
  Prisma,
  ShipmentStatus,
} from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { totalWeight } from '../../../shared/shipping/shipping.tariff.js';
import { OrderService } from '../../ordering/order/order.service.js';
import type {
  CarrierEventDto,
  SimulateShipmentEventDto,
} from './dto/shipping.dto.js';
import { ShippingProviderRegistry } from './providers/shipping-provider.registry.js';
import { NotificationService } from '../../communication/notification/notification.service.js';

/** Hành trình hợp lệ của vận đơn (hãng mô phỏng). */
const SHIP_FLOW: Record<ShipmentStatus, ShipmentStatus[]> = {
  CREATED: ['PICKING', 'CANCELLED'],
  PICKING: ['IN_TRANSIT', 'FAILED'],
  IN_TRANSIT: ['DELIVERED', 'FAILED'],
  FAILED: ['IN_TRANSIT', 'RETURNING'],
  RETURNING: ['RETURNED'],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

type CarrierOrderStatus =
  'PENDING_DELIVERY' | 'DELIVERED' | 'DELIVERY_FAILED' | 'CANCELLED';

/** Mốc vận đơn → trạng thái đơn (chỉ khi đơn đang ở `from`). */
const ORDER_EFFECT: Partial<
  Record<
    ShipmentStatus,
    { from: OrderStatus; to: CarrierOrderStatus; reason: string }
  >
> = {
  PICKING: {
    from: 'PENDING_PICKUP',
    to: 'PENDING_DELIVERY',
    reason: 'Đơn vị vận chuyển đã lấy hàng.',
  },
  IN_TRANSIT: {
    from: 'DELIVERY_FAILED',
    to: 'PENDING_DELIVERY',
    reason: 'Đơn vị vận chuyển giao lại.',
  },
  DELIVERED: {
    from: 'PENDING_DELIVERY',
    to: 'DELIVERED',
    reason: 'Đơn vị vận chuyển báo đã giao thành công.',
  },
  FAILED: {
    from: 'PENDING_DELIVERY',
    to: 'DELIVERY_FAILED',
    reason: 'Đơn vị vận chuyển báo giao thất bại.',
  },
  RETURNED: {
    from: 'DELIVERY_FAILED',
    to: 'CANCELLED',
    reason: 'Hàng đã hoàn về shop.',
  },
};

const EVENT_NOTES: Record<ShipmentStatus, string> = {
  CREATED: 'Đã tạo vận đơn, chờ lấy hàng.',
  PICKING: 'Shipper đã lấy hàng.',
  IN_TRANSIT: 'Đang vận chuyển.',
  DELIVERED: 'Giao hàng thành công.',
  FAILED: 'Giao hàng không thành công.',
  RETURNING: 'Đang hoàn hàng về shop.',
  RETURNED: 'Đã hoàn hàng về shop.',
  CANCELLED: 'Vận đơn đã hủy.',
};

const shipmentInclude = {
  events: { orderBy: { occurredAt: 'asc' as const } },
} satisfies Prisma.ShipmentInclude;

/**
 * Vận đơn (GĐ3.6–3.8). Shop tạo vận đơn cho đơn đã xác nhận; hãng mô phỏng báo hành trình qua webhook có ký,
 * mỗi mốc ghi một ShipmentEvent (chống trùng theo eventKey) và đổi trạng thái đơn qua job nền (thử lại khi lỗi).
 */
@Injectable()
export class ShipmentService implements OnModuleInit {
  private readonly logger = new Logger(ShipmentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly config: ConfigService,
    private readonly orderService: OrderService,
    private readonly providers: ShippingProviderRegistry,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.register('shipment:create', (payload) =>
      this.registerWithCarrier((payload as { shipmentId: number }).shipmentId),
    );
    this.jobs.register('shipment:apply-order', (payload) =>
      this.applyOrderEffect(
        payload as {
          orderId: number;
          from: OrderStatus;
          to: CarrierOrderStatus;
          reason: string;
        },
      ),
    );
    // GĐ3.7: dò lại định kỳ — mốc vận đơn đã ghi mà trạng thái đơn chưa theo kịp (job đổi đơn chết / bị xóa).
    this.jobs.registerRecurring('shipment:reconcile', 5 * 60_000, () =>
      this.reconcile(),
    );
  }

  // ---------- Shop ----------

  async findForOrder(orderId: number, userId: number, roleName: string) {
    await this.orderService.findOneManage(orderId, userId, roleName);
    return this.prisma.shipment.findUnique({
      where: { orderId },
      include: shipmentInclude,
    });
  }

  /** Tạo vận đơn qua hãng cho đơn đang chờ lấy hàng. Đăng ký mã vận đơn chạy nền (job `shipment:create`). */
  async create(orderId: number, userId: number, roleName: string) {
    const order = await this.orderService.findOneManage(
      orderId,
      userId,
      roleName,
    );
    if (order.status !== 'PENDING_PICKUP') {
      throw new BadRequestException(
        'Chỉ tạo vận đơn cho đơn đã xác nhận, đang chờ lấy hàng.',
      );
    }
    const shopId = order.createdById ?? userId;
    const setting = await this.prisma.shopSetting.findUnique({
      where: { sellerId: shopId },
      select: { pickupProvinceCode: true, shippingProvider: true },
    });
    const provider = this.providers.carrier(setting?.shippingProvider);
    if (!setting?.pickupProvinceCode) {
      throw new BadRequestException(
        'Chưa chọn tỉnh/thành lấy hàng trong Cài đặt shop.',
      );
    }
    const lines = await this.prisma.productSKUSnapshot.findMany({
      where: { orderId },
      select: { quantity: true, sku: { select: { weightGram: true } } },
    });
    const data = {
      shopId,
      provider: provider.code,
      status: 'CREATED' as const,
      trackingCode: null,
      fee: order.shippingFee ?? 0,
      codAmount: order.paymentMethod === 'COD' ? (order.totalAmount ?? 0) : 0,
      weightGram: totalWeight(
        lines.map((l) => ({
          weightGram: l.sku.weightGram,
          quantity: l.quantity,
        })),
      ),
      fromProvinceCode: setting.pickupProvinceCode,
      toProvinceCode: order.shippingProvinceCode ?? null,
      lastError: null,
    };

    const shipment = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.shipment.findUnique({
        where: { orderId },
        select: { id: true, status: true },
      });
      let id: number;
      if (existing) {
        // Vận đơn cũ đã hủy thì tạo lại trên cùng dòng (orderId duy nhất).
        const reused = await tx.shipment.updateMany({
          where: { id: existing.id, status: 'CANCELLED' },
          data,
        });
        if (reused.count !== 1)
          throw new ConflictException('Đơn này đã có vận đơn.');
        id = existing.id;
      } else {
        id = (
          await tx.shipment.create({
            data: { ...data, orderId },
            select: { id: true },
          })
        ).id;
      }
      await this.jobs.enqueue(
        'shipment:create',
        { shipmentId: id },
        { dedupeKey: `shipment:create:${id}:${randomUUID()}` },
        tx,
      );
      return id;
    });
    return this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipment },
      include: shipmentInclude,
    });
  }

  /** Shop hủy vận đơn khi hãng chưa lấy hàng. */
  async cancel(orderId: number, userId: number, roleName: string) {
    await this.orderService.findOneManage(orderId, userId, roleName);
    const shipment = await this.prisma.shipment.findUnique({
      where: { orderId },
    });
    if (!shipment) throw new NotFoundException('Đơn chưa có vận đơn.');
    await this.handleEvent({
      shipmentId: shipment.id,
      status: 'CANCELLED',
      eventKey: `shop-cancel:${randomUUID()}`,
      note: 'Shop hủy vận đơn.',
    });
    return this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipment.id },
      include: shipmentInclude,
    });
  }

  /**
   * Mô phỏng hãng gửi một mốc hành trình (demo; tắt ở production). Đóng vai hãng thật: ký payload rồi gọi
   * HTTP vào chính webhook `POST /shipping/webhooks/sim`, nên đi đúng đường xác thực + chống trùng.
   */
  async simulate(
    orderId: number,
    dto: SimulateShipmentEventDto,
    userId: number,
    roleName: string,
  ) {
    if (this.config.get('NODE_ENV') === 'production')
      throw new NotFoundException();
    await this.orderService.findOneManage(orderId, userId, roleName);
    const shipment = await this.prisma.shipment.findUnique({
      where: { orderId },
    });
    if (!shipment?.trackingCode)
      throw new BadRequestException(
        'Vận đơn chưa có mã từ hãng, thử lại sau vài giây.',
      );
    const body = {
      trackingCode: shipment.trackingCode,
      status: dto.status,
      eventKey: `sim:${randomUUID()}`,
      ...(dto.note ? { note: dto.note } : {}),
    };
    const res = await fetch(
      `http://127.0.0.1:${this.config.get('PORT')}/shipping/webhooks/sim`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-sim-signature': this.providers.sim.sign(body),
        },
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new BadRequestException(
        err?.message ?? `Webhook hãng mô phỏng lỗi ${res.status}.`,
      );
    }
    return this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipment.id },
      include: shipmentInclude,
    });
  }

  // ---------- Hãng vận chuyển ----------

  /** Webhook của hãng `code`: kiểm chữ ký rồi xử lý mốc. Gửi lặp cùng eventKey trả `duplicate: true`. */
  async webhook(
    dto: CarrierEventDto,
    signature: string | undefined,
    code: 'SIM' = 'SIM',
  ) {
    if (!this.providers.carrier(code).verifyWebhook(dto, signature)) {
      throw new UnauthorizedException('Chữ ký webhook không hợp lệ.');
    }
    const shipment = await this.prisma.shipment.findUnique({
      where: { trackingCode: dto.trackingCode },
      select: { id: true, provider: true },
    });
    if (!shipment || shipment.provider !== code)
      throw new NotFoundException('Không tìm thấy vận đơn.');
    return this.handleEvent({
      shipmentId: shipment.id,
      status: dto.status,
      eventKey: dto.eventKey,
      note: dto.note,
      occurredAt: dto.occurredAt,
    });
  }

  private async handleEvent(e: {
    shipmentId: number;
    status: ShipmentStatus;
    eventKey: string;
    note?: string;
    occurredAt?: Date;
  }) {
    const result = await this.prisma.$transaction(async (tx) => {
      const inserted = await tx.shipmentEvent.createMany({
        data: [
          {
            shipmentId: e.shipmentId,
            eventKey: e.eventKey,
            status: e.status,
            note: e.note || EVENT_NOTES[e.status],
            occurredAt: e.occurredAt ?? new Date(),
          },
        ],
        skipDuplicates: true,
      });
      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: e.shipmentId },
      });
      if (inserted.count === 0)
        return {
          duplicate: true,
          status: shipment.status,
          orderId: null as number | null,
        };

      if (!SHIP_FLOW[shipment.status].includes(e.status)) {
        throw new BadRequestException(
          `Vận đơn đang "${EVENT_NOTES[shipment.status]}" — không chuyển được sang mốc này.`,
        );
      }
      const claimed = await tx.shipment.updateMany({
        where: { id: shipment.id, status: shipment.status },
        data: { status: e.status },
      });
      if (claimed.count !== 1)
        throw new ConflictException(
          'Vận đơn vừa được cập nhật, vui lòng thử lại.',
        );

      const effect = ORDER_EFFECT[e.status];
      if (effect) {
        await this.jobs.enqueue(
          'shipment:apply-order',
          { orderId: shipment.orderId, ...effect },
          {
            dedupeKey: `shipment:order:${shipment.id}:${e.eventKey}`,
            maxAttempts: 6,
          },
          tx,
        );
      }
      return { duplicate: false, status: e.status, orderId: shipment.orderId };
    });
    // UC14: mốc vận chuyển mới (lấy hàng, đang giao...) → báo màn hình đơn của người mua/shop tải lại ngay.
    if (!result.duplicate && result.orderId != null) {
      const orderId = result.orderId;
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        select: { userId: true, createdById: true },
      });
      if (order) {
        this.notifications.pushOrderUpdated(
          { userId: order.userId, shopId: order.createdById },
          { orderId, shipmentStatus: e.status },
        );
      }
    }
    return { duplicate: result.duplicate, status: result.status };
  }

  /** Job: gọi hãng của vận đơn để cấp mã vận đơn. */
  private async registerWithCarrier(shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
    });
    if (!shipment || shipment.status !== 'CREATED' || shipment.trackingCode)
      return;
    const trackingCode = await this.providers
      .carrier(shipment.provider)
      .createTrackingCode(shipmentId);
    await this.prisma.$transaction(async (tx) => {
      const set = await tx.shipment.updateMany({
        where: { id: shipmentId, status: 'CREATED', trackingCode: null },
        data: { trackingCode },
      });
      if (set.count !== 1) return;
      await tx.shipmentEvent.createMany({
        data: [
          {
            shipmentId,
            eventKey: `created:${trackingCode}`,
            status: 'CREATED',
            note: EVENT_NOTES.CREATED,
            occurredAt: new Date(),
          },
        ],
        skipDuplicates: true,
      });
    });
  }

  /** Chuỗi bước đơn cần đi để khớp mốc vận đơn hiện tại (mỗi bước chỉ chạy khi đơn đang ở `from`). */
  private static readonly CATCH_UP: Partial<
    Record<ShipmentStatus, Array<keyof typeof ORDER_EFFECT>>
  > = {
    PICKING: ['PICKING', 'IN_TRANSIT'],
    IN_TRANSIT: ['PICKING', 'IN_TRANSIT'],
    DELIVERED: ['PICKING', 'IN_TRANSIT', 'DELIVERED'],
    FAILED: ['PICKING', 'FAILED'],
    RETURNING: ['PICKING', 'FAILED'],
    RETURNED: ['PICKING', 'FAILED', 'RETURNED'],
  };

  /** Job định kỳ (GĐ3.7): vận đơn đứng yên > 2 phút mà đơn chưa theo kịp thì áp lại từng bước còn thiếu. */
  private async reconcile() {
    const shipments = await this.prisma.shipment.findMany({
      where: {
        provider: { not: 'SELF' },
        status: {
          in: [
            'PICKING',
            'IN_TRANSIT',
            'DELIVERED',
            'FAILED',
            'RETURNING',
            'RETURNED',
          ],
        },
        updatedAt: { lt: new Date(Date.now() - 120_000) },
        order: { status: { notIn: ['DELIVERED', 'CANCELLED', 'RETURNED'] } },
      },
      select: { orderId: true, status: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    let fixed = 0;
    for (const s of shipments) {
      for (const step of ShipmentService.CATCH_UP[s.status] ?? []) {
        const effect = ORDER_EFFECT[step]!;
        const order = await this.prisma.order.findUnique({
          where: { id: s.orderId },
          select: { status: true },
        });
        if (order?.status !== effect.from) continue;
        await this.orderService.applyCarrierStatus(
          s.orderId,
          effect.to,
          effect.from,
          `${effect.reason} (đối soát)`,
        );
        fixed++;
      }
    }
    if (fixed)
      this.logger.warn(
        `Đối soát vận đơn: đã áp lại ${fixed} bước trạng thái đơn`,
      );
  }

  /** Job: đổi trạng thái đơn theo mốc vận đơn; đơn đã ở đích thì bỏ qua, đơn đã rẽ hướng khác thì ghi log. */
  private async applyOrderEffect(p: {
    orderId: number;
    from: OrderStatus;
    to: CarrierOrderStatus;
    reason: string;
  }) {
    const order = await this.prisma.order.findUnique({
      where: { id: p.orderId },
      select: { status: true },
    });
    if (!order || order.status === p.to) return;
    if (order.status !== p.from) {
      this.logger.warn(
        `Bỏ qua đổi đơn #${p.orderId} sang ${p.to}: đơn đang ${order.status}, cần ${p.from}`,
      );
      return;
    }
    await this.orderService.applyCarrierStatus(
      p.orderId,
      p.to,
      p.from,
      p.reason,
    );
  }
}
