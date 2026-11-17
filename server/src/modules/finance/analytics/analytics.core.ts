export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Khóa ngày theo UTC để khớp cột @db.Date (tránh lệch múi giờ). */
export function todayKey() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function orderTotal(
  snapshots: Array<{ price: number; quantity: number }>,
) {
  return round2(
    snapshots.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );
}
