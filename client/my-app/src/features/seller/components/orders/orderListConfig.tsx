import type { SellerOrderControllerSearch200ItemsItem } from '@/api/hooks';
import clsx from 'clsx';
import {
  CheckCircle2,
  Clock,
  Truck,
  Box,
  RotateCcw,
  Ban,
  AlertTriangle
} from 'lucide-react';
import type {
  FulfillmentControllerBulkBody,
  SellerOrderControllerSearchParams,
  SellerOrderControllerUpdateStatusBody,
} from '@/api/hooks';
import {
  formatDateTime,
  orderStatusLabel,
} from '@/utils/format';

export type OrderStatusValue = SellerOrderControllerUpdateStatusBody['status'];

export type OrderTab = 'all' | NonNullable<SellerOrderControllerSearchParams['status']>;

export const PAGE_SIZE = 20;

export const TABS: { id: OrderTab; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'PENDING_CONFIRMATION', label: 'Chờ xác nhận' },
  { id: 'PENDING_PICKUP', label: 'Chờ lấy hàng' },
  { id: 'PENDING_DELIVERY', label: 'Đang giao' },
  { id: 'DELIVERY_FAILED', label: 'Giao thất bại' },
  { id: 'DELIVERED', label: 'Đã giao' },
  { id: 'CANCELLED', label: 'Đã hủy' },
  { id: 'RETURNED', label: 'Trả hàng' },
];

/** Đơn trong danh sách quản lý (kèm hạn xử lý `sla`). */
export /** Đơn trong danh sách quản lý (kèm hạn xử lý `sla`). */
type ManageOrder = SellerOrderControllerSearch200ItemsItem;

export const NEXT_ACTIONS: Record<
  string,
  { status: OrderStatusValue; label: string; danger?: boolean }[]
> = {
  PENDING_CONFIRMATION: [
    { status: 'PENDING_PICKUP', label: 'Xác nhận' },
    { status: 'CANCELLED', label: 'Hủy', danger: true },
  ],
  PENDING_PICKUP: [
    { status: 'PENDING_DELIVERY', label: 'Giao hàng' },
    { status: 'CANCELLED', label: 'Hủy', danger: true },
  ],
  PENDING_DELIVERY: [
    { status: 'DELIVERED', label: 'Đã giao' },
    { status: 'RETURNED', label: 'Trả hàng', danger: true },
  ],
  DELIVERED: [{ status: 'RETURNED', label: 'Nhận trả', danger: true }],
  RETURNED: [],
  CANCELLED: [],
};

/** GĐ4.4: nhãn hạn xử lý dưới trạng thái — "còn 5 giờ để xác nhận", "quá hạn bàn giao 3 giờ". */
export /** GĐ4.4: nhãn hạn xử lý dưới trạng thái — "còn 5 giờ để xác nhận", "quá hạn bàn giao 3 giờ". */
function renderSla(sla: ManageOrder['sla']) {
  if (!sla) return null;
  const ms = new Date(sla.deadline).getTime() - Date.now();
  const hours = Math.max(1, Math.round(Math.abs(ms) / 3_600_000));
  const what = sla.kind === 'CONFIRM' ? 'xác nhận' : 'bàn giao';
  const text = sla.state === 'OVERDUE' ? `Quá hạn ${what} ${hours} giờ` : `Còn ${hours} giờ để ${what}`;
  return (
    <span
      title={`Hạn ${what}: ${formatDateTime(sla.deadline)}`}
      className={clsx(
        'mt-1 flex items-center gap-1 text-xs font-semibold',
        sla.state === 'OVERDUE' ? 'text-accent' : sla.state === 'SOON' ? 'text-gold-strong' : 'text-ink-soft',
      )}
    >
      {sla.state !== 'OK' && <AlertTriangle size={11} aria-hidden />}
      {text}
    </span>
  );
}

export type BulkAction = FulfillmentControllerBulkBody['action'];

export const BULK_LABEL: Record<BulkAction, string> = {
  CONFIRM: 'Xác nhận',
  CREATE_SHIPMENT: 'Tạo vận đơn',
  CANCEL: 'Hủy',
};

export function renderStatusBadge(status: string) {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-ink bg-paper-emit border border-line/80">
          <Clock size={12} className="text-ink shrink-0" />
          Chờ xác nhận
        </span>
      );
    case 'PENDING_PICKUP':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-gold-strong bg-gold-soft border border-gold/30 shadow-2xs">
          <Box size={12} className="text-gold-strong shrink-0" />
          Chờ lấy hàng
        </span>
      );
    case 'PENDING_DELIVERY':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-ink bg-paper-emit border border-line/80">
          <Truck size={12} className="text-ink shrink-0" />
          Đang giao
        </span>
      );
    case 'DELIVERED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-success bg-success/10 border border-success/30">
          <CheckCircle2 size={12} className="text-success shrink-0" />
          Đã giao
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-accent bg-accent-soft border border-accent/30">
          <Ban size={12} className="text-accent shrink-0" />
          Đã hủy
        </span>
      );
    case 'DELIVERY_FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-accent bg-accent-soft border border-accent/30">
          <AlertTriangle size={12} className="text-accent shrink-0" />
          Giao thất bại
        </span>
      );
    case 'RETURNED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-ink bg-paper-emit border border-line/80">
          <RotateCcw size={12} className="text-ink shrink-0" />
          Trả hàng
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold text-ink bg-paper-emit border border-line">
          {orderStatusLabel(status)}
        </span>
      );
  }
}
