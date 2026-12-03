import { tr } from '@/lib/i18n';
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
  'Danh mục 5': tr('common.dong_ho_thiet_bi_deo'),
  'Accessories & Peripherals': tr('common.phu_kien_ngoai_vi'),
  'Laptops & Monitors': tr('common.laptop_man_hinh'),
  'Phones & Tablets': tr('common.dien_thoai_tablet'),
  'Smart Devices': tr('common.thiet_bi_thong_minh'),
  'Audio': tr('common.tai_nghe_am_thanh'),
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
    PENDING_CONFIRMATION: tr('common.cho_xac_nhan'),
    PENDING_PICKUP: tr('common.cho_lay_hang'),
    PENDING_DELIVERY: tr('common.dang_giao'),
    DELIVERED: tr('common.da_giao'),
    RETURNED: tr('common.da_tra_hang'),
    CANCELLED: tr('common.da_huy'),
    DELIVERY_FAILED: tr('common.giao_that_bai'),
  };
  return labels[status] ?? status;
}

/** GĐ3: trạng thái vận đơn. */
export function shipmentStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    CREATED: tr('common.da_tao_van_don'),
    PICKING: tr('common.da_lay_hang'),
    IN_TRANSIT: tr('common.dang_van_chuyen'),
    DELIVERED: tr('common.giao_thanh_cong'),
    FAILED: tr('common.giao_that_bai'),
    RETURNING: tr('common.dang_hoan_hang'),
    RETURNED: tr('common.da_hoan_ve_shop'),
    CANCELLED: tr('common.da_huy_van_don'),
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
    PENDING: tr('common.cho_duyet'),
    APPROVED: tr('common.da_duyet_cho_chuyen'),
    PAID: tr('common.da_chuyen_tien'),
    FAILED: tr('common.chuyen_loi_da_hoan_vi'),
    REJECTED: tr('common.tu_choi'),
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
    WITHDRAW: tr('common.rut_tien'),
    REFUND: tr('common.hoan_tra'),
    WITHDRAW_REVERSAL: tr('common.hoan_lenh_rut'),
    OPENING: tr('common.so_du_mo_dau'),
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
