import { createHash } from 'node:crypto';
import { RiskPriority, RiskRule } from '../../../../generated/prisma/client.js';

export interface CodRiskOrder {
  id: number;
  status: string;
  createdAt: Date;
  snapshots: Array<{ price: number; discountAmount: number; quantity: number }>;
  history: Array<{
    id: number;
    newStatus: string;
    actorType: string;
    createdAt: Date;
  }>;
}

export interface RiskEvidence {
  eventCount: number;
  denominator: number;
  ratio: number;
  priority: RiskPriority;
  snapshotValue: number;
  orderIds: number[];
  distinctDays: number;
  lastAdverseEventId: number;
  evidenceVersion: string;
}

export function evaluateCodRisk(
  rule: RiskRule,
  orders: CodRiskOrder[],
): RiskEvidence | null {
  const cancelledActor = rule === 'BUYER_CANCEL' ? 'BUYER' : 'SELLER';
  const denominator =
    rule === 'SELLER_RETURN'
      ? orders.filter(
          (order) =>
            order.status === 'DELIVERED' || order.status === 'RETURNED',
        ).length
      : orders.length;
  const matches = orders.flatMap((order) => {
    if (rule === 'SELLER_RETURN') {
      if (order.status !== 'RETURNED') return [];
      const event = order.history
        .filter((item) => item.newStatus === 'RETURNED')
        .at(-1);
      return event ? [{ order, event }] : [];
    }
    if (order.status !== 'CANCELLED') return [];
    const event = order.history.find(
      (item) =>
        item.newStatus === 'CANCELLED' && item.actorType === cancelledActor,
    );
    return event ? [{ order, event }] : [];
  });
  const eventCount = matches.length;
  const ratio = denominator ? eventCount / denominator : 0;
  const minimumRatio = rule === 'BUYER_CANCEL' ? 0.5 : 0.3;
  if (eventCount < 3 || ratio < minimumRatio) return null;
  const distinctDays = new Set(
    matches.map(({ event }) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(event.createdAt),
    ),
  ).size;
  if (rule === 'BUYER_CANCEL' && distinctDays < 2) return null;
  const snapshotValue = matches.reduce(
    (sum, { order }) =>
      sum +
      order.snapshots.reduce(
        (subtotal, item) => subtotal + item.price * item.quantity,
        0,
      ),
    0,
  );
  const orderIds = matches.map(({ order }) => order.id).sort((a, b) => b - a);
  const lastAdverseEventId = Math.max(...matches.map(({ event }) => event.id));
  const evidenceVersion = createHash('sha256')
    .update(
      JSON.stringify({
        version: 2,
        rule,
        denominator,
        snapshotValue,
        events: matches
          .map(({ order, event }) => [order.id, event.id])
          .sort((a, b) => a[0] - b[0]),
      }),
    )
    .digest('hex');
  return {
    eventCount,
    denominator,
    ratio,
    priority: eventCount >= 5 || ratio >= 0.7 ? 'HIGH' : 'MEDIUM',
    snapshotValue,
    orderIds: orderIds.slice(0, 20),
    distinctDays,
    lastAdverseEventId,
    evidenceVersion,
  };
}
