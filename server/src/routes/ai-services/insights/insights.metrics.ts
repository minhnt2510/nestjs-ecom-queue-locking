export type Evidence = {
  id: string;
  title: string;
  values: Record<string, number | string | null>;
  target: 'products' | 'orders';
  signal: boolean;
  source?: 'orders' | 'catalog';
  scope?: 'period' | 'current';
};
type Row = {
  id: number;
  createdAt: Date;
  status: string;
  snapshots: {
    price: number;
    quantity: number;
    skuId: number;
    productName: string;
  }[];
};
export function periods(days: number, now = new Date()) {
  const end = new Date(
    Math.floor((now.getTime() + 7 * 3600000) / 86400000) * 86400000 -
      7 * 3600000,
  );
  return {
    start: new Date(+end - days * 86400000),
    end,
    previousStart: new Date(+end - 2 * days * 86400000),
  };
}
export function summarize(rows: Row[]) {
  const statuses: Record<string, number> = {};
  const sales = new Map<
    number,
    { skuId: number; name: string; quantity: number; value: number }
  >();
  let deliveredValue = 0;
  for (const row of rows) {
    statuses[row.status] = (statuses[row.status] ?? 0) + 1;
    if (row.status !== 'DELIVERED') continue;
    for (const item of row.snapshots) {
      const value = item.price * item.quantity;
      deliveredValue += value;
      const sku = sales.get(item.skuId) ?? {
        skuId: item.skuId,
        name: item.productName,
        quantity: 0,
        value: 0,
      };
      sku.quantity += item.quantity;
      sku.value += value;
      sales.set(item.skuId, sku);
    }
  }
  const delivered = statuses.DELIVERED ?? 0;
  return {
    total: rows.length,
    statuses,
    delivered,
    deliveredValue: Math.round(deliveredValue * 100) / 100,
    averageDeliveredValue: delivered
      ? Math.round((deliveredValue / delivered) * 100) / 100
      : null,
    cancelled: statuses.CANCELLED ?? 0,
    returned: statuses.RETURNED ?? 0,
    cancelRatio: rows.length ? (statuses.CANCELLED ?? 0) / rows.length : null,
    returnRatio: rows.length ? (statuses.RETURNED ?? 0) / rows.length : null,
    sales: [...sales.values()].sort(
      (a, b) => b.quantity - a.quantity || a.skuId - b.skuId,
    ),
  };
}
