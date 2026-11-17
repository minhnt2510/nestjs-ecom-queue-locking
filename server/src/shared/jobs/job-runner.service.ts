import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { hostname } from 'node:os';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../../generated/prisma/client.js';
import { ConfigService } from '../config/config.service.js';
import { PrismaService } from '../services/prisma.service.js';

/**
 * Hàng đợi công việc trên PostgreSQL (GĐ1.1).
 *
 * - Lấy việc bằng `FOR UPDATE SKIP LOCKED`: nhiều tiến trình chạy song song
 *   không bao giờ lấy trùng một job.
 * - Job RUNNING quá `lockedUntil` (tiến trình chết giữa chừng) được lấy lại.
 * - Lỗi thì thử lại với thời gian chờ tăng dần; quá `maxAttempts` thì DEAD.
 * - `dedupeKey` (unique) chống tạo trùng job cho cùng một việc.
 *
 * Mọi mốc thời gian trong SQL dùng `now() AT TIME ZONE 'UTC'` vì Prisma lưu
 * `timestamp(3)` theo giờ UTC, không phụ thuộc TimeZone của phiên Postgres.
 */
export type JobContext = { jobId: number; attempt: number; type: string };
export type JobHandler = (payload: unknown, ctx: JobContext) => Promise<void>;

export interface EnqueueOptions {
  runAt?: Date;
  dedupeKey?: string;
  maxAttempts?: number;
}

interface RecurringJob {
  type: string;
  everyMs: number;
}

type ClaimedJob = {
  id: number;
  type: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
};

const TICK_MS = 1_000;
const BATCH = 5;
const LOCK_MINUTES = 5;
/** Thời gian chờ trước lần thử lại thứ n (giây): 10s, 1 phút, 5 phút, 30 phút, 2 giờ. */
const BACKOFF_SECONDS = [10, 60, 300, 1800, 7200];

@Injectable()
export class JobRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobRunnerService.name);
  private readonly handlers = new Map<string, JobHandler>();
  private readonly recurring: RecurringJob[] = [];
  private readonly workerId = `${hostname()}:${process.pid}:${randomUUID().slice(0, 8)}`;
  private timer: NodeJS.Timeout | undefined;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    // Tắt được khi cần chạy nhiều instance mà chỉ một số làm worker.
    if (this.config.get('NODE_ENV') === 'test') return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Đăng ký hàm xử lý cho một loại job. Gọi trong onModuleInit của module sở hữu. */
  register(type: string, handler: JobHandler) {
    if (this.handlers.has(type))
      throw new Error(`Job handler "${type}" đã được đăng ký`);
    this.handlers.set(type, handler);
  }

  /**
   * Việc định kỳ: mỗi khoảng `everyMs` tạo đúng một job (dedupeKey theo khung thời gian),
   * nên chạy nhiều instance cũng không chạy trùng.
   */
  registerRecurring(type: string, everyMs: number, handler: JobHandler) {
    this.register(type, handler);
    this.recurring.push({ type, everyMs });
  }

  /** Thêm job. Truyền `tx` để job chỉ tồn tại nếu transaction nghiệp vụ commit. */
  async enqueue(
    type: string,
    payload: Prisma.InputJsonValue = {},
    options: EnqueueOptions = {},
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma;
    const created = await db.backgroundJob.createMany({
      data: [
        {
          type,
          payload,
          runAt: options.runAt ?? new Date(),
          dedupeKey: options.dedupeKey,
          maxAttempts: options.maxAttempts ?? 5,
        },
      ],
      skipDuplicates: true,
    });
    return created.count === 1;
  }

  private readonly lastSlot = new Map<string, number>();

  private async scheduleRecurring() {
    const now = Date.now();
    for (const job of this.recurring) {
      const slot = Math.floor(now / job.everyMs);
      // Mỗi khung thời gian chỉ thử tạo một lần trong tiến trình này; dedupeKey lo phần nhiều tiến trình.
      if (this.lastSlot.get(job.type) === slot) continue;
      await this.enqueue(
        job.type,
        {},
        { dedupeKey: `${job.type}@${slot}`, maxAttempts: 1 },
      );
      this.lastSlot.set(job.type, slot);
    }
  }

  private async claim(): Promise<ClaimedJob[]> {
    return this.prisma.$queryRaw<ClaimedJob[]>`
      UPDATE "BackgroundJob"
         SET "status" = 'RUNNING',
             "lockedBy" = ${this.workerId},
             "lockedUntil" = (now() AT TIME ZONE 'UTC') + make_interval(mins => ${LOCK_MINUTES}),
             "attempts" = "attempts" + 1,
             "updatedAt" = (now() AT TIME ZONE 'UTC')
       WHERE "id" IN (
             SELECT "id" FROM "BackgroundJob"
              WHERE ("status" = 'QUEUED' AND "runAt" <= (now() AT TIME ZONE 'UTC'))
                 OR ("status" = 'RUNNING' AND "lockedUntil" < (now() AT TIME ZONE 'UTC'))
              ORDER BY "runAt", "id"
              FOR UPDATE SKIP LOCKED
              LIMIT ${BATCH})
      RETURNING "id", "type", "payload", "attempts", "maxAttempts"`;
  }

  /** Một vòng: lên lịch việc định kỳ, lấy tối đa BATCH job và chạy lần lượt. */
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.scheduleRecurring();
      // UPDATE … RETURNING không giữ thứ tự của ORDER BY: xếp lại theo id để chạy đúng thứ tự tạo
      // (sự kiện miền của cùng một đơn/vận đơn phải được xử lý tuần tự).
      const jobs = (await this.claim()).sort((a, b) => a.id - b.id);
      for (const job of jobs) await this.run(job);
    } catch (error) {
      this.logger.warn(`Job runner tick failed: ${String(error)}`);
    } finally {
      this.busy = false;
    }
  }

  private async run(job: ClaimedJob) {
    const handler = this.handlers.get(job.type);
    try {
      if (!handler) throw new Error(`Chưa đăng ký handler cho "${job.type}"`);
      await handler(job.payload, {
        jobId: job.id,
        attempt: job.attempts,
        type: job.type,
      });
      await this.prisma.backgroundJob.updateMany({
        where: { id: job.id, lockedBy: this.workerId },
        data: {
          status: 'SUCCEEDED',
          finishedAt: new Date(),
          lockedBy: null,
          lockedUntil: null,
          lastError: null,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const dead = !handler || job.attempts >= job.maxAttempts;
      const wait =
        BACKOFF_SECONDS[
          Math.min(job.attempts - 1, BACKOFF_SECONDS.length - 1)
        ] ?? 60;
      await this.prisma.backgroundJob.updateMany({
        where: { id: job.id, lockedBy: this.workerId },
        data: {
          status: dead ? 'DEAD' : 'QUEUED',
          runAt: dead ? undefined : new Date(Date.now() + wait * 1000),
          finishedAt: dead ? new Date() : null,
          lockedBy: null,
          lockedUntil: null,
          lastError: message.slice(0, 2000),
        },
      });
      if (dead)
        this.logger.error(
          `Job #${job.id} (${job.type}) DEAD sau ${job.attempts} lần: ${message}`,
        );
    }
  }

  // ─── Quản trị ──────────────────────────────────────────────────────────

  async stats() {
    const rows = await this.prisma.backgroundJob.groupBy({
      by: ['type', 'status'],
      _count: { _all: true },
    });
    return rows.map((r) => ({
      type: r.type,
      status: r.status,
      count: r._count._all,
    }));
  }

  async list(filter: {
    status?: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'DEAD';
    type?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.BackgroundJobWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.type ? { type: filter.type } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.backgroundJob.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.prisma.backgroundJob.count({ where }),
    ]);
    return { items, total, page: filter.page, limit: filter.limit };
  }

  /** Chạy lại job DEAD: đưa về QUEUED, đếm lại số lần thử. */
  async retry(id: number) {
    const updated = await this.prisma.backgroundJob.updateMany({
      where: { id, status: 'DEAD' },
      data: {
        status: 'QUEUED',
        attempts: 0,
        runAt: new Date(),
        finishedAt: null,
        lastError: null,
      },
    });
    return { retried: updated.count === 1 };
  }

  /** Xóa job đã xong quá `days` ngày để bảng không phình. */
  async purgeFinished(days = 7) {
    const before = new Date(Date.now() - days * 86_400_000);
    const removed = await this.prisma.backgroundJob.deleteMany({
      where: { status: 'SUCCEEDED', finishedAt: { lt: before } },
    });
    return removed.count;
  }
}
