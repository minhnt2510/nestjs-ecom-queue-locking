import { useEffect, useState } from 'react';
import {
  PackageCheck,
  Store,
  TriangleAlert,
  Truck,
  Undo2,
} from 'lucide-react';
import { type Journey, type JourneyStage } from '@/features/orders/utils/shipmentJourney';
import {
  findProvinceInText,
  isLikelyStreetAddress,
  provinceByCode,
  type VnProvince,
} from '@/constants/vnProvinces';
import { formatDateTime } from '@/utils/format';
import { VIETNAM_CENTER, WEEKDAYS } from '@/features/orders/components/shipment/map/mapTheme';
import { type LatLng, type ShipmentMapPlace } from '@/features/orders/components/shipment/map/types';
import { tr } from '@/lib/i18n';

export interface ResolvedPlace {
  name: string;
  /** Dòng địa chỉ hiển thị dưới bản đồ */
  label: string;
  /** Chuỗi gửi cho Google: địa chỉ + tỉnh/thành + quốc gia */
  query: string;
  /** Toạ độ ước tính theo tỉnh/thành (khi chưa geocode được địa chỉ chi tiết) */
  approx: LatLng;
  province?: VnProvince;
  known: boolean;
}

export function resolvePlace(place: ShipmentMapPlace): ResolvedPlace {
  const address = place.address?.trim() ?? '';
  const province = provinceByCode(place.provinceCode) ?? findProvinceInText(address);
  const addProvince = province && findProvinceInText(address)?.code !== province.code ? province.name : null;
  const label = [address, addProvince].filter(Boolean).join(', ');
  // Địa chỉ gõ không rõ ràng (vd. "xzczxcx") thì Google không tìm ra → tìm theo tỉnh/thành để vẫn vẽ được tuyến.
  const searchable = address && (isLikelyStreetAddress(address) || !province) ? label : (province?.name ?? '');
  return {
    name: place.name,
    label: label || tr('orders.chua_co_dia_chi'),
    query: [searchable, tr('orders.viet_nam')].filter(Boolean).join(', '),
    approx: province ? { lat: province.lat, lng: province.lng } : VIETNAM_CENTER,
    province,
    known: searchable !== '',
  };
}

export const lerp = (a: LatLng, b: LatLng, t: number): LatLng => ({
  lat: a.lat + (b.lat - a.lat) * t,
  lng: a.lng + (b.lng - a.lng) * t,
});

export function dayLabel(ms: number) {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function etaText(journey: Journey): string {
  if (journey.stage === 'DELIVERED') {
    return journey.deliveredAt ? tr('orders.da_giao', { v: formatDateTime(new Date(journey.deliveredAt)) }) : tr('orders.da_giao_thanh_cong');
  }
  if (!journey.eta) return journey.title;
  const from = dayLabel(journey.eta.from);
  const to = dayLabel(journey.eta.to);
  const prefix = journey.stage === 'FAILED' ? tr('orders.giao_lai_du_kien') : tr('orders.du_kien_giao');
  return from === to ? `${prefix} ${from}` : `${prefix} ${from} – ${to}`;
}

export function StageIcon({ stage, size }: { stage: JourneyStage; size: number }) {
  if (stage === 'DELIVERED') return <PackageCheck size={size} aria-hidden />;
  if (stage === 'FAILED') return <TriangleAlert size={size} aria-hidden />;
  if (stage === 'RETURNING' || stage === 'RETURNED') return <Undo2 size={size} aria-hidden />;
  if (stage === 'PREPARING' || stage === 'AWAITING_PICKUP') return <Store size={size} aria-hidden />;
  return <Truck size={size} aria-hidden />;
}

/** Giờ hiện tại, cập nhật định kỳ để kiện hàng trên bản đồ nhích theo thời gian vận chuyển. */
export /** Giờ hiện tại, cập nhật định kỳ để kiện hàng trên bản đồ nhích theo thời gian vận chuyển. */
function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}
