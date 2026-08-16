export function formatVND(value: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value);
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

export function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING_CONFIRMATION: 'Chờ xác nhận',
    CONFIRMED: 'Đã xác nhận',
    SHIPPING: 'Đang giao',
    COMPLETED: 'Hoàn thành',
    CANCELLED: 'Đã hủy',
  };
  return labels[status] ?? status;
}

export function orderStatusClass(status: string): string {
  if (status === 'CANCELLED') return 'badge--blocked';
  if (status === 'COMPLETED') return 'badge--active';
  return '';
}
