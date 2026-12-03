import type { Zone } from '@/constants/vnProvinces';
import { tr } from '@/lib/i18n';

/**
 * Hành trình kiện hàng cho bản đồ theo dõi đơn: chặng hiện tại, vị trí ước tính trên tuyến và ngày giao dự kiến.
 * Chỉ dựa trên dữ liệu thật của đơn (trạng thái, lịch sử, mốc vận đơn); vị trí giữa đường là ước tính theo thời gian
 * vì hãng vận chuyển mô phỏng không gửi toạ độ GPS.
 */
export type JourneyStage =
  | 'PREPARING'
  | 'AWAITING_PICKUP'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNING'
  | 'RETURNED';

export interface JourneyShipment {
  status: string;
  events: ReadonlyArray<{ status: string; occurredAt: string }>;
}

export interface JourneyInput {
  orderStatus: string;
  orderCreatedAt: string;
  history?: ReadonlyArray<{ status: string; createdAt: string }>;
  shipment?: JourneyShipment | null;
  zone: Zone;
  now: number;
}

export interface Journey {
  stage: JourneyStage;
  /** Vị trí kiện hàng trên tuyến xưởng → người nhận, từ 0 đến 1 */
  progress: number;
  title: string;
  detail: string;
  tone: 'progress' | 'success' | 'warning';
  /** Khoảng thời gian giao dự kiến (ms); null khi đã giao hoặc hàng đang/đã hoàn về shop */
  eta: { from: number; to: number } | null;
  deliveredAt: number | null;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Thời gian vận chuyển ước tính theo vùng, cùng cách chia vùng với phí ship. */
const TRANSIT_HOURS: Record<Zone, number> = {
  SAME_PROVINCE: 24,
  SAME_REGION: 48,
  NEAR_REGION: 72,
  CROSS_REGION: 96,
};

/** Thời gian shop xác nhận, đóng gói và bàn giao cho hãng. */
const HANDOVER_HOURS = 24;

const toMs = (iso?: string | null) => {
  const t = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(t) ? t : undefined;
};

const latest = (times: Array<number | undefined>) => {
  const valid = times.filter((t): t is number => t !== undefined);
  return valid.length ? Math.max(...valid) : undefined;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function stageOf(orderStatus: string, shipmentStatus?: string): JourneyStage {
  switch (shipmentStatus) {
    case 'CREATED':
      return 'AWAITING_PICKUP';
    case 'PICKING':
      return 'PICKED_UP';
    case 'IN_TRANSIT':
      return 'IN_TRANSIT';
    case 'DELIVERED':
      return 'DELIVERED';
    case 'FAILED':
      return 'FAILED';
    case 'RETURNING':
      return 'RETURNING';
    case 'RETURNED':
      return 'RETURNED';
  }
  // Chưa có vận đơn (hoặc vận đơn đã hủy): suy từ trạng thái đơn
  switch (orderStatus) {
    case 'PENDING_PICKUP':
      return 'AWAITING_PICKUP';
    case 'PENDING_DELIVERY':
      return 'IN_TRANSIT';
    case 'DELIVERED':
    case 'RETURNED':
      return 'DELIVERED';
    case 'DELIVERY_FAILED':
      return 'FAILED';
    default:
      return 'PREPARING';
  }
}

export function computeJourney({ orderStatus, orderCreatedAt, history = [], shipment, zone, now }: JourneyInput): Journey {
  const transit = TRANSIT_HOURS[zone] * HOUR;
  const created = toMs(orderCreatedAt) ?? now;
  const eventAt = (status: string) =>
    latest((shipment?.events ?? []).filter((e) => e.status === status).map((e) => toMs(e.occurredAt)));
  const historyAt = (status: string) =>
    latest(history.filter((h) => h.status === status).map((h) => toMs(h.createdAt)));
  /** Giao trong ngày: từ lúc hàng chạy xong tuyến (hoặc từ bây giờ nếu đã trễ) tới hết ngày hôm sau. */
  const etaAfter = (start: number) => {
    const from = Math.max(start + transit, now);
    return { from, to: from + DAY };
  };
  const pickedAt = eventAt('PICKING') ?? historyAt('PENDING_DELIVERY');
  const stage = stageOf(orderStatus, shipment?.status === 'CANCELLED' ? undefined : shipment?.status);

  switch (stage) {
    case 'PREPARING':
      return {
        stage,
        progress: 0,
        tone: 'progress',
        title: tr('orders.shop_dang_chuan_bi_hang'),
        detail: tr('orders.don_dang_cho_shop_xac_nhan'),
        eta: etaAfter(Math.max(created + HANDOVER_HOURS * HOUR, now)),
        deliveredAt: null,
      };
    case 'AWAITING_PICKUP':
      return {
        stage,
        progress: 0,
        tone: 'progress',
        title: tr('orders.cho_shipper_lay_hang'),
        detail: shipment
          ? tr('orders.van_don_da_tao_shipper_se')
          : tr('orders.shop_da_xac_nhan_don_va'),
        eta: etaAfter(Math.max(created + HANDOVER_HOURS * HOUR, now)),
        deliveredAt: null,
      };
    case 'PICKED_UP':
      return {
        stage,
        progress: 0.05,
        tone: 'progress',
        title: tr('orders.shipper_da_lay_hang'),
        detail: tr('orders.kien_hang_da_roi_xuong_dang'),
        eta: etaAfter(pickedAt ?? now),
        deliveredAt: null,
      };
    case 'IN_TRANSIT': {
      const start = eventAt('IN_TRANSIT') ?? pickedAt ?? created + HANDOVER_HOURS * HOUR;
      return {
        stage,
        progress: 0.08 + 0.84 * clamp01((now - start) / transit),
        tone: 'progress',
        title: tr('orders.dang_van_chuyen'),
        detail: tr('orders.kien_hang_dang_tren_duong_toi'),
        eta: etaAfter(start),
        deliveredAt: null,
      };
    }
    case 'DELIVERED':
      return {
        stage,
        progress: 1,
        tone: 'success',
        title: tr('orders.da_giao_thanh_cong'),
        detail: tr('orders.kien_hang_da_toi_tay_nguoi'),
        eta: null,
        deliveredAt: eventAt('DELIVERED') ?? historyAt('DELIVERED') ?? null,
      };
    case 'FAILED':
      return {
        stage,
        progress: 0.94,
        tone: 'warning',
        title: tr('orders.giao_hang_chua_thanh_cong'),
        detail: tr('orders.shipper_se_lien_he_giao_lai'),
        eta: { from: now + DAY, to: now + 2 * DAY },
        deliveredAt: null,
      };
    case 'RETURNING': {
      const start = eventAt('RETURNING') ?? now;
      return {
        stage,
        progress: Math.max(0.04, 0.94 * (1 - clamp01((now - start) / transit))),
        tone: 'warning',
        title: tr('orders.dang_hoan_hang_ve_shop'),
        detail: tr('orders.don_khong_giao_duoc_kien_hang'),
        eta: null,
        deliveredAt: null,
      };
    }
    case 'RETURNED':
      return {
        stage,
        progress: 0,
        tone: 'warning',
        title: tr('orders.da_hoan_hang_ve_shop'),
        detail: tr('orders.kien_hang_da_ve_lai_xuong'),
        eta: null,
        deliveredAt: null,
      };
  }
}
