import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  OVERDUE_NOTICE_WINDOW_HOURS,
  SHOP_RESPONSE_HOURS,
} from './returns.core.js';
import { ReturnsSupportService } from './returns-support.service.js';

/** Job quét yêu cầu trả hàng quá hạn xử lý và nhắc các bên. */
@Injectable()
export class ReturnOverdueService implements OnModuleInit {
  private readonly logger = new Logger(ReturnOverdueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly support: ReturnsSupportService,
  ) {}

  onModuleInit() {
    this.jobs.register('returns:overdue-notice', async (payload) => {
      await this.sendOverdueNotice((payload as { returnId: number }).returnId);
    });
    this.jobs.registerRecurring(
      'returns:overdue-scan',
      30 * 60_000,
      async () => {
        await this.scanOverdue();
      },
    );
  }

  /**
   * Shop quá SHOP_RESPONSE_HOURS giờ chưa phản hồi: KHÔNG tự chuyển sàn, mà báo người mua rằng họ có thể
   * khiếu nại (nút hiện trong chi tiết đơn) và nhắc shop. Mỗi yêu cầu chỉ báo một lần (dedupeKey theo yêu cầu).
   */
  async scanOverdue(now = new Date()) {
    const due = new Date(now.getTime() - SHOP_RESPONSE_HOURS * 3_600_000);
    const from = new Date(
      due.getTime() - OVERDUE_NOTICE_WINDOW_HOURS * 3_600_000,
    );
    const stale = await this.prisma.returnRequest.findMany({
      where: { status: 'REQUESTED', createdAt: { lt: due, gte: from } },
      select: { id: true },
      take: 200,
    });
    let queued = 0;
    for (const r of stale) {
      if (
        await this.jobs.enqueue(
          'returns:overdue-notice',
          { returnId: r.id },
          { dedupeKey: `return-overdue:${r.id}`, maxAttempts: 3 },
        )
      )
        queued++;
    }
    if (queued)
      this.logger.log(`Báo quá hạn phản hồi cho ${queued} yêu cầu trả hàng`);
    return queued;
  }

  private async sendOverdueNotice(returnId: number) {
    const r = await this.prisma.returnRequest.findUnique({
      where: { id: returnId },
      select: {
        id: true,
        status: true,
        orderId: true,
        shopId: true,
        buyerId: true,
      },
    });
    if (!r || r.status !== 'REQUESTED') return; // shop đã xử lý trong lúc chờ
    await this.support.notifyBuyer(
      r.buyerId,
      'Shop chưa phản hồi yêu cầu trả hàng',
      `Yêu cầu #${r.id} (đơn #${r.orderId}): shop chưa phản hồi sau ${SHOP_RESPONSE_HOURS} giờ. Bạn có thể bấm "Khiếu nại lên sàn" trong chi tiết đơn để sàn xem xét.`,
      r.id,
    );
    await this.support.notifyShop(
      r.shopId,
      'Yêu cầu trả hàng quá hạn phản hồi',
      `Yêu cầu #${r.id} (đơn #${r.orderId}) đã quá ${SHOP_RESPONSE_HOURS} giờ chưa phản hồi — người mua có thể khiếu nại lên sàn. Hãy xử lý sớm.`,
      r.id,
    );
  }
}
