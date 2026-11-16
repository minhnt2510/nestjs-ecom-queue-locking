import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { JobRunnerService } from '../jobs/job-runner.service.js';
import { PrismaService } from '../services/prisma.service.js';

/**
 * Outbox sự kiện miền (GĐ1.3), chạy trên hàng đợi BackgroundJob (job loại `domain-event`).
 *
 * `emit()` ghi job bằng chính transaction nghiệp vụ, nên sự kiện chỉ tồn tại khi dữ liệu
 * đã commit. Worker của hàng đợi gọi các listener; listener lỗi thì job được thử lại
 * (tối đa MAX_ATTEMPTS lần, có backoff): listener phải chịu được việc chạy lại (at-least-once).
 */
export type DomainEventType =
  | 'ORDER_CREATED'
  | 'ORDER_STATUS_CHANGED'
  | 'STOCK_LOW'
  | 'STOCK_ADJUSTED'
  // GĐ5.8: SKU về 0 / có hàng lại (tự ẩn–hiện sản phẩm)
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

const JOB_TYPE = 'domain-event';
const MAX_ATTEMPTS = 5;

@Injectable()
export class DomainEventsService implements OnModuleInit {
  private readonly listeners = new Map<string, Listener[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
  ) {}

  onModuleInit() {
    this.jobs.register(JOB_TYPE, async (payload, ctx) => {
      const input = payload as Omit<DomainEventRecord, 'id' | 'attempts'>;
      const event: DomainEventRecord = {
        ...input,
        id: ctx.jobId,
        attempts: ctx.attempt,
      };
      for (const listener of this.listeners.get(event.type) ?? [])
        await listener(event);
    });
  }

  on(type: DomainEventType, listener: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  /** Ghi sự kiện trong transaction nghiệp vụ `tx`. */
  emit(tx: Prisma.TransactionClient, event: DomainEventInput) {
    return this.jobs.enqueue(
      JOB_TYPE,
      {
        type: event.type,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        shopId: event.shopId ?? null,
        payload: event.payload ?? {},
      },
      { maxAttempts: MAX_ATTEMPTS },
      tx,
    );
  }

  /** Số sự kiện chưa phát và số sự kiện đã hết lượt thử (cho màn quản trị). */
  async backlog() {
    const [pending, failed] = await Promise.all([
      this.prisma.backgroundJob.count({
        where: { type: JOB_TYPE, status: { in: ['QUEUED', 'RUNNING'] } },
      }),
      this.prisma.backgroundJob.count({
        where: { type: JOB_TYPE, status: 'DEAD' },
      }),
    ]);
    return { pending, failed };
  }
}
