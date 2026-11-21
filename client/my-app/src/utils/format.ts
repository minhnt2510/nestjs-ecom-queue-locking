export function formatVND(value: number): string {
  return '₫' + Math.round(value).toLocaleString('vi-VN');
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString('vi-VN');
}

export function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString('vi-VN');
}

interface Translatable {
  name: string;
  language?: { code?: string };
}

const REAL_NAMES: Record<string, string> = {
  'Brand 1': 'Apple',
  'Brand 2': 'Samsung',
  'Brand 3': 'Sony',
  'Brand 4': 'Xiaomi',
  'Brand 5': 'LG',
  'Danh mục 5': 'Đồng hồ & Thiết bị đeo',
  'Accessories & Peripherals': 'Phụ kiện & Ngoại vi',
  'Laptops & Monitors': 'Laptop & Màn hình',
  'Phones & Tablets': 'Điện thoại & Tablet',
  'Smart Devices': 'Thiết bị thông minh',
  'Audio': 'Tai nghe & Âm thanh',
};

export function cleanName(name: string | undefined): string | undefined {
  if (!name) return undefined;
  return REAL_NAMES[name] ?? name;
}

export function pickName<T extends Translatable>(
  translations: T[] | undefined,
): string | undefined {
  if (!translations?.length) return undefined;
  const raw = (
    translations.find((item) => item.language?.code === 'vi') ?? translations[0]
  ).name;
  return cleanName(raw);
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
    DELIVERY_FAILED: 'Giao thất bại',
  };
  return labels[status] ?? status;
}

/** GĐ3: trạng thái vận đơn. */
export function shipmentStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    CREATED: 'Đã tạo vận đơn',
    PICKING: 'Đã lấy hàng',
    IN_TRANSIT: 'Đang vận chuyển',
    DELIVERED: 'Giao thành công',
    FAILED: 'Giao thất bại',
    RETURNING: 'Đang hoàn hàng',
    RETURNED: 'Đã hoàn về shop',
    CANCELLED: 'Đã hủy vận đơn',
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
    DELIVERY_FAILED: 'badge--blocked',
  };
  return classes[status] ?? '';
}

export function withdrawalStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Chờ duyệt',
    APPROVED: 'Đã duyệt · chờ chuyển',
    PAID: 'Đã chuyển tiền',
    FAILED: 'Chuyển lỗi · đã hoàn ví',
    REJECTED: 'Từ chối',
  };
  return labels[status] ?? status;
}

export function withdrawalStatusClass(status: string): string {
  const classes: Record<string, string> = {
    PENDING: 'badge--pending',
    APPROVED: 'badge--pending',
    PAID: 'badge--active',
    FAILED: 'badge--blocked',
    REJECTED: 'badge--blocked',
  };
  return classes[status] ?? '';
}

export function walletTransactionTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    REVENUE: 'Doanh thu',
    WITHDRAW: 'Rút tiền',
    REFUND: 'Hoàn trả',
    WITHDRAW_REVERSAL: 'Hoàn lệnh rút',
    OPENING: 'Số dư mở đầu',
  };
  return labels[type] ?? type;
}

export function imageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|blob:|data:)/.test(url)) return url;
  // Ảnh demo (public/uploads/products|feed|brands...) do frontend phục vụ; chỉ file tải lên server mới đi qua API
  if (!/^\/?uploads\/(\d{4}\/|evidence\/)/.test(url)) return url;
  return (import.meta.env.VITE_API_URL ?? 'http://localhost:3000') + (url.startsWith('/') ? '' : '/') + url;
}

export const formatCurrency = formatVND;

/**
 * Tỷ lệ chuyển đổi = đơn hợp lệ / lượt xem sản phẩm. Trên 100% nghĩa là lượt xem chưa được ghi đủ
 * (vd. đơn tạo từ dữ liệu mẫu), nên không hiện con số vô lý.
 */
export function conversionText(rate: number | null | undefined): string {
  if (rate == null || !Number.isFinite(rate) || rate > 1) return '—';
  return `${(rate * 100).toFixed(1)}%`;
}
