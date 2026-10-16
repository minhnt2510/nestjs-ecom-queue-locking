import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { ConfigService } from '../config/config.service.js';
import { PrismaService } from '../services/prisma.service.js';

/**
 * Outbox sự kiện miền (GĐ1.3).
 *
 * `emit()` ghi sự kiện bằng chính transaction nghiệp vụ, nên sự kiện chỉ tồn tại
 * khi dữ liệu đã commit. Vòng phát lấy sự kiện chưa xử lý bằng
 * `FOR UPDATE SKIP LOCKED`, gọi các listener, rồi đánh dấu đã xử lý trong cùng
 * transaction. Listener lỗi thì sự kiện được thử lại (tối đa MAX_ATTEMPTS lần):
 * listener phải chịu được việc chạy lại (at-least-once).
 */
export type DomainEventType =
  | 'ORDER_CREATED'
  | 'ORDER_STATUS_CHANGED'
  | 'STOCK_LOW'
  | 'STOCK_ADJUSTED'
  // GĐ5.8–5.9: SKU về 0 / có hàng lại (tự ẩn–hiện sản phẩm, báo người đăng ký)
  | 'STOCK_OUT'
  | 'STOCK_RESTOCKED';

export interface DomainEventInput {
  type: DomainEventType;
  aggregateType: 'ORDER' | 'SKU' | 'PAYMENT_INTENT' | 'PRODUCT';
  aggregateId: number;
  shopId?: number | null;
  payload?: Prisma.InputJsonValue;
}

export interface DomainEventRecord {
  id: number;
  type: DomainEventType;
  aggregateType: string;
  aggregateId: number;
  shopId: number | null;
  payload: unknown;
  attempts: number;
}

type Listener = (event: DomainEventRecord) => Promise<void>;

const TICK_MS = 1_000;
const BATCH = 20;
const MAX_ATTEMPTS = 5;

@Injectable()
export class DomainEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DomainEventsService.name);
  private readonly listeners = new Map<string, Listener[]>();
  private timer: NodeJS.Timeout | undefined;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    if (this.config.get('NODE_ENV') === 'test') return;
    this.timer = setInterval(() => void this.dispatch(), TICK_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  on(type: DomainEventType, listener: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  /** Ghi sự kiện trong transaction nghiệp vụ `tx`. */
  emit(tx: Prisma.TransactionClient, event: DomainEventInput) {
    return tx.domainEvent.create({
      data: {
        type: event.type,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        shopId: event.shopId ?? null,
        payload: event.payload ?? {},
      },
    });
  }

  /** Một vòng phát: xử lý tối đa BATCH sự kiện theo thứ tự id. */
  async dispatch() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.prisma.$transaction(
        async (tx) => {
          const events = await tx.$queryRaw<DomainEventRecord[]>`
            SELECT "id", "type", "aggregateType", "aggregateId", "shopId", "payload", "attempts"
              FROM "DomainEvent"
             WHERE "processedAt" IS NULL AND "attempts" < ${MAX_ATTEMPTS}
             ORDER BY "id"
             FOR UPDATE SKIP LOCKED
             LIMIT ${BATCH}`;
          for (const event of events) {
            try {
              for (const listener of this.listeners.get(event.type) ?? []) await listener(event);
              await tx.domainEvent.update({
                where: { id: event.id },
                data: { processedAt: new Date(), attempts: { increment: 1 }, lastError: null },
              });
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error);
              await tx.domainEvent.update({
                where: { id: event.id },
                data: { attempts: { increment: 1 }, lastError: message.slice(0, 2000) },
              });
              this.logger.warn(`Sự kiện #${event.id} (${event.type}) lỗi: ${message}`);
            }
          }
        },
        { timeout: 30_000 },
      );
    } catch (error) {
      this.logger.warn(`Domain event dispatch failed: ${String(error)}`);
    } finally {
      this.busy = false;
    }
  }

  /** Số sự kiện chưa phát và số sự kiện đã hết lượt thử (cho màn quản trị). */
  async backlog() {
    const [pending, failed] = await Promise.all([
      this.prisma.domainEvent.count({ where: { processedAt: null, attempts: { lt: MAX_ATTEMPTS } } }),
      this.prisma.domainEvent.count({ where: { processedAt: null, attempts: { gte: MAX_ATTEMPTS } } }),
    ]);
    return { pending, failed };
  }
}
