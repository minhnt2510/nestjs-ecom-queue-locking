import { type Journey } from '@/features/orders/utils/shipmentJourney';
import { type LatLng } from '@/features/orders/components/shipment/map/types';

export const ACCENT = '#b31217';

export const INK = '#211d19';

/** Tâm lãnh thổ — khi không xác định được tỉnh/thành của một đầu tuyến */
export /** Tâm lãnh thổ — khi không xác định được tỉnh/thành của một đầu tuyến */
const VIETNAM_CENTER: LatLng = { lat: 16.0471, lng: 107.5 };

export const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Bản đồ JS chưa hiện sau thời gian này → hiện ngay Google Maps nhúng, bản JS vẫn thử tiếp ở nền. */
export /** Bản đồ JS chưa hiện sau thời gian này → hiện ngay Google Maps nhúng, bản JS vẫn thử tiếp ở nền. */
const EMBED_GRACE_MS = 2_500;

/** Bản đồ JS vẫn chưa hiện sau thời gian này (mạng chậm, bị chặn) → thôi thử, giữ bản nhúng. */
export /** Bản đồ JS vẫn chưa hiện sau thời gian này (mạng chậm, bị chặn) → thôi thử, giữ bản nhúng. */
const SDK_TIMEOUT_MS = 15_000;

export const TONE_ICON: Record<Journey['tone'], string> = {
  progress: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-gold-soft text-gold-strong',
};

export const TONE_CHIP: Record<Journey['tone'], string> = {
  progress: 'bg-accent-soft text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-gold-soft text-gold-strong',
};

export const TONE_BAR: Record<Journey['tone'], string> = {
  progress: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-gold',
};
