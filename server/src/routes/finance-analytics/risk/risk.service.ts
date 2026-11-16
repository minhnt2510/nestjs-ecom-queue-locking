import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  RiskCaseStatus,
  RiskPriority,
  RiskRule,
  RiskSubjectType,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { AiService } from '../../ai-services/ai/ai.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { evaluateCodRisk, type CodRiskOrder } from './risk-rules.js';

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const RULES: Record<RiskSubjectType, RiskRule[]> = {
  BUYER: ['BUYER_CANCEL'],
  SELLER: ['SELLER_CANCEL', 'SELLER_RETURN'],
};
type EvaluationCount = { changed: number; expired: number };
function riskLockKey(subjectId: number, rule: RiskRule) {
  return (
    subjectId * 10 +
    (rule === 'BUYER_CANCEL' ? 1 : rule === 'SELLER_CANCEL' ? 2 : 3)
  );
}
const ORDER_SELECT = {
  id: true,
  status: true,
  createdAt: true,
  snapshots: { select: { price: true, discountAmount: true, quantity: true } },
  history: {
    where: { newStatus: { in: ['CANCELLED', 'RETURNED'] as const } },
    select: { id: true, newStatus: true, actorType: true, createdAt: true },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.OrderSelect;

/** Một mốc trong lịch sử hồ sơ rủi ro (lưu trong cột JSON `RiskCase.events`, mới nhất trước). */
export interface RiskCaseEvent {
  id: number;
  actorId: number | null;
  action: string;
  reason: string | null;
  evidence: unknown;
  createdAt: string;
}

@Injectable()
export class RiskService {
  private readonly logger = new Logger(RiskService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly notification: NotificationService,
    private readonly ai: AiService,
  ) {}

  // Event evaluation is deliberately detached from the order transaction.
  evaluateOrderSafely(orderId: number): void {
    void this.evaluateOrder(orderId).catch((error: unknown) => {
      this.logger.error(
        `COD risk evaluation failed for order ${orderId}: ${String(error)}`,
      );
    });
  }

  private async evaluateOrder(orderId: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        paymentMethod: 'COD',
        deletedAt: null,
        createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
      },
      select: { userId: true, createdById: true },
    });
    if (!order) return;
    await this.evaluateSubject('BUYER', order.userId);
    if (order.createdById)
      await this.evaluateSubject('SELLER', order.createdById);
  }

  private async loadOrders(
    subjectType: RiskSubjectType,
    subjectId: number,
    tx: Prisma.TransactionClient,
  ): Promise<CodRiskOrder[]> {
    const rows: CodRiskOrder[] = [];
    let cursor: number | undefined;
    do {
      const batch = await tx.order.findMany({
        where: {
          paymentMethod: 'COD',
          deletedAt: null,
          createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
          ...(subjectType === 'BUYER'
            ? { userId: subjectId }
            : { createdById: subjectId }),
        },
        select: ORDER_SELECT,
        orderBy: { id: 'asc' },
        take: 250,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      rows.push(...(batch as CodRiskOrder[]));
      if (batch.length < 250) break;
      cursor = batch.at(-1)?.id;
    } while (cursor);
    return rows;
  }

  private async evaluateSubject(
    subjectType: RiskSubjectType,
    subjectId: number,
  ): Promise<EvaluationCount> {
    let changed = 0;
    let expired = 0;
    for (const rule of RULES[subjectType]) {
      const outcome = await this.prisma.$transaction(
        async (tx) => {
          // Serialize the same subject/rule so a repeated event or concurrent scan cannot duplicate the audit event.
          const lockKey = riskLockKey(subjectId, rule);
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(${lockKey})::text AS locked`;
          const orders = await this.loadOrders(subjectType, subjectId, tx);
          const result = evaluateCodRisk(rule, orders);
          const current = await tx.riskCase.findUnique({
            where: {
              subjectType_subjectId_rule: { subjectType, subjectId, rule },
            },
          });
          if (!result) {
            if (current?.status !== 'OPEN' && current?.status !== 'IN_REVIEW')
              return {
                changed: false,
                expired: false,
                notify: false,
                caseId: null,
              };
            await tx.riskCase.update({
              where: { id: current.id },
              data: { status: 'EXPIRED' },
            });
            await this.addEvent(tx, current.id, {
              action: 'AUTO_EXPIRED',
              reason: 'Không còn đạt ngưỡng cảnh báo trong 30 ngày gần nhất',
            });
            return {
              changed: true,
              expired: true,
              notify: false,
              caseId: null,
            };
          }
          const evidence = {
            windowDays: 30,
            orderIds: result.orderIds,
            distinctDays: result.distinctDays,
            eventCount: result.eventCount,
            denominator: result.denominator,
            ratio: result.ratio,
            snapshotValue: result.snapshotValue,
            note: 'Chỉ là tín hiệu cần rà soát, không kết luận gian lận.',
          };
          if (
            current?.evidenceVersion === result.evidenceVersion &&
            current.status !== 'EXPIRED'
          )
            return {
              changed: false,
              expired: false,
              notify: false,
              caseId: null,
            };
          const reopened =
            !!current &&
            (current.status === 'EXPIRED' ||
              (['RESOLVED', 'DISMISSED'].includes(current.status) &&
                result.lastAdverseEventId > current.lastAdverseEventId));
          const data = {
            priority: result.priority,
            eventCount: result.eventCount,
            denominator: result.denominator,
            ratio: result.ratio,
            snapshotValue: result.snapshotValue,
            evidence,
            evidenceVersion: result.evidenceVersion,
            lastAdverseEventId: Math.max(
              current?.lastAdverseEventId ?? 0,
              result.lastAdverseEventId,
            ),
          };
          const riskCase = current
            ? await tx.riskCase.update({
                where: { id: current.id },
                data: {
                  ...data,
                  ...(reopened ? { status: 'OPEN' as const } : {}),
                },
              })
            : await tx.riskCase.create({
                data: { subjectType, subjectId, rule, ...data },
              });
          await this.addEvent(tx, riskCase.id, {
            action: !current
              ? 'DETECTED'
              : reopened
                ? 'REOPENED'
                : 'EVIDENCE_UPDATED',
            evidence,
          });
          return {
            changed: true,
            expired: false,
            notify: (!current || reopened) && result.priority === 'HIGH',
            caseId: riskCase.id,
          };
        },
        { timeout: 60000 },
      );
      if (outcome.changed) changed++;
      if (outcome.expired) expired++;
      if (outcome.notify) {
        try {
          await this.notification.broadcast(
            'ADMIN',
            'Cảnh báo rủi ro COD mức cao',
            `Có hồ sơ ${rule} mới hoặc được mở lại. Mở Trung tâm rủi ro COD để rà soát.`,
            { referenceId: outcome.caseId!, referenceType: 'RISK_CASE' },
          );
        } catch (error) {
          this.logger.warn(`Risk notification failed: ${String(error)}`);
        }
      }
    }
    return { changed, expired };
  }

  async scan() {
    let cursor: number | undefined;
    let subjects = 0;
    let changed = 0;
    let expired = 0;
    const seenBuyers = new Set<number>();
    const seenSellers = new Set<number>();
    do {
      const batch = await this.prisma.order.findMany({
        where: {
          paymentMethod: 'COD',
          deletedAt: null,
          createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
        },
        select: { id: true, userId: true, createdById: true },
        orderBy: { id: 'asc' },
        take: 250,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!batch.length) break;
      for (const order of batch) {
        if (!seenBuyers.has(order.userId)) {
          seenBuyers.add(order.userId);
          const result = await this.evaluateSubject('BUYER', order.userId);
          changed += result.changed;
          expired += result.expired;
          subjects++;
        }
        if (order.createdById && !seenSellers.has(order.createdById)) {
          seenSellers.add(order.createdById);
          const result = await this.evaluateSubject(
            'SELLER',
            order.createdById,
          );
          changed += result.changed;
          expired += result.expired;
          subjects++;
        }
      }
      if (batch.length < 250) break;
      cursor = batch.at(-1)?.id;
    } while (cursor);
    // Subjects with no recent orders are absent from the order scan, but their
    // open cases still need to leave the current queue when the window expires.
    cursor = undefined;
    do {
      const batch = await this.prisma.riskCase.findMany({
        where: { status: { in: ['OPEN', 'IN_REVIEW'] } },
        select: { id: true, subjectType: true, subjectId: true },
        orderBy: { id: 'asc' },
        take: 250,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!batch.length) break;
      for (const riskCase of batch) {
        const seen =
          riskCase.subjectType === 'BUYER' ? seenBuyers : seenSellers;
        if (seen.has(riskCase.subjectId)) continue;
        seen.add(riskCase.subjectId);
        const result = await this.evaluateSubject(
          riskCase.subjectType,
          riskCase.subjectId,
        );
        changed += result.changed;
        expired += result.expired;
        subjects++;
      }
      if (batch.length < 250) break;
      cursor = batch.at(-1)?.id;
    } while (cursor);
    return { subjects, changed, expired, windowDays: 30 };
  }

  async summary() {
    const grouped = await this.prisma.riskCase.groupBy({
      by: ['status', 'priority'],
      _count: { _all: true },
    });
    return {
      open: grouped
        .filter((g) => g.status === 'OPEN' || g.status === 'IN_REVIEW')
        .reduce((sum, g) => sum + g._count._all, 0),
      high: grouped
        .filter(
          (g) =>
            (g.status === 'OPEN' || g.status === 'IN_REVIEW') &&
            g.priority === 'HIGH',
        )
        .reduce((sum, g) => sum + g._count._all, 0),
    };
  }

  async list(filter: {
    status?: RiskCaseStatus;
    priority?: RiskPriority;
    rule?: RiskRule;
    activeOnly?: boolean;
    page: number;
    limit: number;
  }) {
    const where = {
      status:
        filter.status ??
        (filter.activeOnly
          ? { in: ['OPEN', 'IN_REVIEW'] as RiskCaseStatus[] }
          : undefined),
      priority: filter.priority,
      rule: filter.rule,
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.riskCase.count({ where }),
      this.prisma.riskCase.findMany({
        where,
        orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
    ]);
    return { data, total, page: filter.page, limit: filter.limit };
  }

  async detail(id: number) {
    const riskCase = await this.prisma.riskCase.findUnique({
      where: { id },
    });
    if (!riskCase) throw new NotFoundException('Không tìm thấy hồ sơ rủi ro');
    const subject = await this.prisma.user.findUnique({
      where: { id: riskCase.subjectId },
      select: { id: true, name: true, shopName: true, deletedAt: true },
    });
    return {
      ...riskCase,
      events: (riskCase.events as unknown as RiskCaseEvent[]).slice(0, 100),
      subject: subject
        ? { id: subject.id, name: subject.name, shopName: subject.shopName }
        : null,
    };
  }

  async review(
    id: number,
    status: RiskCaseStatus,
    reason: string | undefined,
    actorId: number,
  ) {
    if (!['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'].includes(status))
      throw new BadRequestException('Trạng thái không hợp lệ');
    if ((status === 'RESOLVED' || status === 'DISMISSED') && !reason?.trim())
      throw new BadRequestException('Cần nhập lý do đóng hoặc bỏ qua');
    const target = await this.prisma.riskCase.findUnique({
      where: { id },
      select: { subjectId: true, rule: true },
    });
    if (!target) throw new NotFoundException('Không tìm thấy hồ sơ rủi ro');
    const updated = await this.prisma.$transaction(
      async (tx) => {
        const lockKey = riskLockKey(target.subjectId, target.rule);
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(${lockKey})::text AS locked`;
        const current = await tx.riskCase.findUnique({ where: { id } });
        if (!current)
          throw new NotFoundException('Không tìm thấy hồ sơ rủi ro');
        const allowed: Record<RiskCaseStatus, RiskCaseStatus[]> = {
          OPEN: ['IN_REVIEW'],
          IN_REVIEW: ['RESOLVED', 'DISMISSED'],
          RESOLVED: [],
          DISMISSED: [],
          EXPIRED: [],
        };
        if (!allowed[current.status].includes(status))
          throw new BadRequestException('Chuyển trạng thái không hợp lệ');
        const next = await tx.riskCase.update({
          where: { id },
          data: { status },
        });
        await this.addEvent(tx, id, {
          actorId,
          action: `REVIEW_${status}`,
          reason: reason?.trim(),
        });
        return next;
      },
      { timeout: 60000 },
    );
    return updated;
  }

  async aiSummary(id: number, actorId: number) {
    const riskCase = await this.detail(id);
    const evidence = riskCase.evidence as Record<string, unknown>;
    const result = await this.ai.summarizeCodRisk({
      rule: riskCase.rule,
      eventCount: riskCase.eventCount,
      denominator: riskCase.denominator,
      ratio: riskCase.ratio,
      snapshotValue: riskCase.snapshotValue,
      orderIds: evidence.orderIds as number[],
    });
    await this.addEvent(this.prisma, id, {
      actorId,
      action: 'AI_SUMMARY_REQUESTED',
      evidence: {
        model: result.model,
        summary: result.text,
        evidenceVersion: riskCase.evidenceVersion,
      },
    });
    return {
      summary: result.text,
      model: result.model,
      evidenceVersion: riskCase.evidenceVersion,
    };
  }

  /** Thêm một mốc vào đầu lịch sử hồ sơ (một câu UPDATE nên an toàn khi chạy đồng thời). */
  private addEvent(
    db: Prisma.TransactionClient | PrismaService,
    caseId: number,
    e: {
      action: string;
      actorId?: number | null;
      reason?: string | null;
      evidence?: unknown;
    },
  ) {
    const entry = JSON.stringify({
      actorId: e.actorId ?? null,
      action: e.action,
      reason: e.reason ?? null,
      evidence: e.evidence ?? null,
      createdAt: new Date().toISOString(),
    });
    return db.$executeRaw`
      UPDATE "RiskCase"
         SET "events" = jsonb_build_array(${entry}::jsonb || jsonb_build_object('id', jsonb_array_length("events") + 1)) || "events"
       WHERE "id" = ${caseId}`;
  }
}
