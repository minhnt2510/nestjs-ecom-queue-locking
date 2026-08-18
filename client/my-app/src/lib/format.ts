export function formatVND(value: number): string {
  return '₫' + Math.round(value).toLocaleString('vi-VN');
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('vi-VN');
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('vi-VN');
}

export function firstImage(images: unknown): string | undefined {
  if (typeof images === 'string') return images;
  if (Array.isArray(images)) {
    return images.find((item): item is string => typeof item === 'string');
  }
  return undefined;
}

interface Translatable {
  name: string;
  language?: { code?: string };
}

export function pickName<T extends Translatable>(
  translations: T[] | undefined,
): string | undefined {
  if (!translations?.length) return undefined;
  return (
    translations.find((item) => item.language?.code === 'vi') ?? translations[0]
  ).name;
}

export function discountPercent(basePrice: number, price: number): number {
  if (price >= basePrice) return 0;
  return Math.round((1 - price / basePrice) * 100);
}

export function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING_CONFIRMATION: 'Chờ xác nhận',
    PENDING_PICKUP: 'Chờ lấy hàng',
    PENDING_DELIVERY: 'Đang giao',
    DELIVERED: 'Đã giao',
    RETURNED: 'Đã trả hàng',
    CANCELLED: 'Đã hủy',
  };
  return labels[status] ?? status;
}

export function orderStatusClass(status: string): string {
  const classes: Record<string, string> = {
    PENDING_CONFIRMATION: 'badge--pending',
    PENDING_PICKUP: 'badge--pending',
    PENDING_DELIVERY: 'badge--pending',
    DELIVERED: 'badge--active',
    RETURNED: 'badge--pending',
    CANCELLED: 'badge--blocked',
  };
  return classes[status] ?? '';
}
