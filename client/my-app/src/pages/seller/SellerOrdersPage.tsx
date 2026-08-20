import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { CheckCircle2, XCircle } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import {
  orderControllerUpdateStatus,
  useOrderControllerFindAllManage,
} from '../../api/hooks';
import type { OrderControllerUpdateStatusBody } from '../../api/hooks';
import { Dialog } from '../../components/ui/Dialog';
import { ProductImage } from '../../components/ProductImage';
import { Button } from '../../components/ui/Button';
import {
  formatDateTime,
  formatVND,
  firstImage,
  orderStatusClass,
  orderStatusLabel,
} from '../../lib/format';

type OrderStatusValue = OrderControllerUpdateStatusBody['status'];

interface ManageOrder {
  id: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  shippingName?: string | null;
  shippingPhone?: string | null;
  shippingAddress?: string | null;
  user?: { id: number; name: string; email: string };
  snapshots: Array<{
    id: number;
    productName: string;
    skuValue: string;
    quantity: number;
    price: number;
    images: unknown;
  }>;
}

/** Các trạng thái có thể chuyển tiếp từ trạng thái hiện tại. */
const NEXT_ACTIONS: Record<string, { status: OrderStatusValue; label: string; danger?: boolean }[]> = {
  PENDING_CONFIRMATION: [
    { status: 'PENDING_PICKUP', label: 'Xác nhận đơn' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  PENDING_PICKUP: [
    { status: 'PENDING_DELIVERY', label: 'Giao vận chuyển' },
    { status: 'CANCELLED', label: 'Hủy đơn', danger: true },
  ],
  PENDING_DELIVERY: [
    { status: 'DELIVERED', label: 'Đã giao' },
    { status: 'RETURNED', label: 'Trả hàng', danger: true },
  ],
  DELIVERED: [{ status: 'RETURNED', label: 'Nhận trả hàng', danger: true }],
  RETURNED: [],
  CANCELLED: [],
};

const TIMELINE = [
  'PENDING_CONFIRMATION',
  'PENDING_PICKUP',
  'PENDING_DELIVERY',
  'DELIVERED',
] as const;

function StatusTimeline({ status }: { status: string }) {
  const index = TIMELINE.indexOf(status as (typeof TIMELINE)[number]);
  const terminal = status === 'CANCELLED' || status === 'RETURNED';

  return (
    <div className="mt-4">
      <div className="flex items-center">
        {TIMELINE.map((step, i) => {
          const done = index >= i;
          const isCurrent = index === i;
          return (
            <div key={step} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center">
                <span
                  className={clsx(
                    'grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold',
                    done ? 'bg-success text-white' : 'bg-line text-ink-soft',
                  )}
                >
                  {done ? <CheckCircle2 size={14} /> : i + 1}
                </span>
                <span
                  className={clsx(
                    'mt-1 w-16 text-center text-[10px] leading-tight',
                    isCurrent ? 'font-bold text-ink' : 'text-ink-soft',
                  )}
                >
                  {orderStatusLabel(step)}
                </span>
              </div>
              {i < TIMELINE.length - 1 && (
                <span
                  className={clsx(
                    'mx-1 mb-4 h-0.5 flex-1 rounded-full',
                    index > i ? 'bg-success' : 'bg-line',
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      {terminal && (
        <p
          className={clsx(
            'mt-3 flex items-center gap-1.5 text-xs font-semibold',
            status === 'CANCELLED' ? 'text-error' : 'text-ink-soft',
          )}
        >
          <XCircle size={14} aria-hidden />
          {orderStatusLabel(status)} — đơn đã kết thúc ở trạng thái này
        </p>
      )}
    </div>
  );
}

export function SellerOrdersPage() {
  const queryClient = useQueryClient();
  const ordersQuery = useOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });
  const [detail, setDetail] = useState<ManageOrder | null>(null);

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: OrderStatusValue }) =>
      orderControllerUpdateStatus(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/orders/manage'] });
      toast.success('Đã cập nhật trạng thái đơn hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const orders = ordersQuery.data ?? [];

  const openDetail = (order: ManageOrder) => setDetail(order);

  const act = (orderId: number, status: OrderStatusValue) => {
    updateMutation.mutate({ id: orderId, status });
  };

  return (
    <div>
      <h1 className="page-title">Đơn hàng của shop</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Xác nhận, giao hàng và theo dõi đơn chứa sản phẩm của bạn — nhấn vào
        dòng để xem chi tiết
      </p>

      <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {ordersQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải đơn hàng…</p>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">
              Chưa có đơn hàng nào
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Khi khách đặt sản phẩm của bạn, đơn hàng sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <table className="tbl min-w-[56rem]">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Trạng thái</th>
                <th>Sản phẩm</th>
                <th>Tổng tiền</th>
                <th>Đặt lúc</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const total = order.snapshots.reduce(
                  (sum, snap) => sum + snap.price * snap.quantity,
                  0,
                );
                const itemCount = order.snapshots.reduce(
                  (sum, snap) => sum + snap.quantity,
                  0,
                );
                const actions = NEXT_ACTIONS[order.status] ?? [];
                const pending =
                  updateMutation.isPending &&
                  updateMutation.variables?.id === order.id;
                return (
                  <tr
                    key={order.id}
                    className="cursor-pointer"
                    onClick={() => openDetail(order)}
                  >
                    <td className="tnum text-sm font-semibold text-ink">
                      #{order.id}
                    </td>
                    <td className="text-sm text-ink">
                      {order.user?.name ?? '—'}
                      <p className="text-xs text-ink-soft">
                        {order.user?.email ?? ''}
                      </p>
                    </td>
                    <td>
                      <span
                        className={clsx('badge', orderStatusClass(order.status))}
                      >
                        {orderStatusLabel(order.status)}
                      </span>
                    </td>
                    <td className="tnum text-sm text-ink-soft">
                      {itemCount} món
                    </td>
                    <td className="tnum text-sm font-bold text-accent">
                      {formatVND(total)}
                    </td>
                    <td className="text-sm text-ink-soft">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        {actions.map((action) => (
                          <button
                            key={action.status}
                            className={clsx(
                              'btn btn--sm',
                              action.danger
                                ? 'btn--ghost text-error'
                                : 'btn--primary',
                            )}
                            disabled={pending}
                            onClick={() => act(order.id, action.status)}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {detail && (
        <Dialog
          open
          title={`Đơn hàng #${detail.id}`}
          onClose={() => setDetail(null)}
        >
          <div className="mt-4 space-y-4">
            {/* khách hàng */}
            <div className="rounded-md bg-paper-emit px-3 py-2.5 text-sm">
              <p className="font-semibold text-ink">
                {detail.user?.name ?? 'Khách vãng lai'}
              </p>
              <p className="text-xs text-ink-soft">{detail.user?.email ?? ''}</p>
              <p className="mt-1 text-xs text-ink-soft">
                Đặt lúc {formatDateTime(detail.createdAt)} · Cập nhật{' '}
                {formatDateTime(detail.updatedAt)}
              </p>
            </div>

            {/* giao hàng */}
            {detail.shippingAddress && (
              <div className="rounded-md border border-line px-3 py-2.5 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  Giao hàng
                </p>
                <p className="mt-1.5 font-semibold text-ink">
                  {detail.shippingName || '—'}
                  {detail.shippingPhone && (
                    <span className="tnum ml-2 font-normal text-ink-soft">
                      {detail.shippingPhone}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  {detail.shippingAddress}
                </p>
              </div>
            )}

            {/* trạng thái */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  Trạng thái
                </p>
                <span
                  className={clsx('badge', orderStatusClass(detail.status))}
                >
                  {orderStatusLabel(detail.status)}
                </span>
              </div>
              <StatusTimeline status={detail.status} />
            </div>

            {/* sản phẩm */}
            <div className="flex flex-col divide-y divide-line">
              {detail.snapshots.map((snap) => (
                <div key={snap.id} className="flex items-center gap-3 py-2.5">
                  <ProductImage
                    src={firstImage(snap.images)}
                    alt=""
                    className="h-11 w-11 flex-shrink-0 rounded-md border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {snap.productName}
                    </p>
                    <p className="text-xs text-ink-soft">
                      <span className="tnum">{snap.skuValue}</span>
                      {snap.quantity > 1 && (
                        <span className="tnum ml-1.5 font-semibold text-ink">
                          × {snap.quantity}
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="tnum text-sm font-semibold text-ink">
                    {formatVND(snap.price * snap.quantity)}
                  </p>
                </div>
              ))}
            </div>

            {/* tổng */}
            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
              <span className="text-sm font-semibold text-ink-soft">
                Tổng tiền
              </span>
              <span className="tnum text-xl font-extrabold text-accent">
                {formatVND(
                  detail.snapshots.reduce(
                    (sum, snap) => sum + snap.price * snap.quantity,
                    0,
                  ),
                )}
              </span>
            </div>

            {/* thao tác */}
            {(NEXT_ACTIONS[detail.status] ?? []).length > 0 && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                {NEXT_ACTIONS[detail.status].map((action) => (
                  <Button
                    key={action.status}
                    variant={action.danger ? 'ghost' : 'primary'}
                    loading={
                      updateMutation.isPending &&
                      updateMutation.variables?.id === detail.id
                    }
                    onClick={() => act(detail.id, action.status)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
