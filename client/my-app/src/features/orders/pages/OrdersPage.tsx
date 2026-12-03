import { useState } from 'react';
import { BuyerCancelDialog } from '@/features/orders/components/BuyerCancelDialog';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, Store } from 'lucide-react';
import clsx from 'clsx';
import {
  useBuyerOrderControllerFindAll,
} from '@/api/hooks';
import type { BuyerOrderControllerFindAll200Item } from '@/api/hooks';
import { orderTotal } from '@/features/orders/components/OrderTotals';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '@/utils/format';
import { tr } from '@/lib/i18n';

type Order = BuyerOrderControllerFindAll200Item;

export function OrdersPage() {
  const navigate = useNavigate();
  const ordersQuery = useBuyerOrderControllerFindAll(
    { status: '' },
    {
      query: { select: (res) => res.data },
    },
  );
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelling, setCancelling] = useState<Order | null>(null);


  const raw = ordersQuery.data;
  const orders: Order[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as any)?.data)
      ? (raw as any).data
      : [];
  const filtered = statusFilter
    ? orders.filter((o) => o.status === statusFilter)
    : orders;

  const FILTERS = [
    { key: '', label: tr('orders.tat_ca') },
    { key: 'PENDING_CONFIRMATION', label: tr('orders.cho_xac_nhan') },
    { key: 'PENDING_PICKUP', label: tr('orders.cho_lay_hang') },
    { key: 'PENDING_DELIVERY', label: tr('orders.dang_giao') },
    { key: 'DELIVERED', label: tr('orders.da_giao_2') },
    { key: 'CANCELLED', label: tr('orders.da_huy') },
    { key: 'RETURNED', label: tr('orders.da_tra') },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{tr('orders.don_mua')}</h1>
        <span className="text-sm text-ink-soft">
          {tr('orders.theo_doi_trang_thai_va_huy')}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={tr('orders.loc_trang_thai_don')}>
        {FILTERS.map((f) => {
          const count =
            f.key === ''
              ? orders?.length ?? 0
              : orders?.filter((o) => o.status === f.key).length ?? 0;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={statusFilter === f.key}
              className={clsx(
                'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                statusFilter === f.key
                  ? 'bg-accent text-white'
                  : 'bg-white text-ink-soft shadow-[var(--shadow-card)] hover:text-accent',
              )}
              onClick={() => setStatusFilter(f.key)}
            >
              {f.label}
              <span className="tnum ml-1 opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-4">
        {ordersQuery.isPending ? (
          <div className="rounded-xl bg-white p-12 text-center text-sm text-ink-soft shadow-[var(--shadow-card)]">
            {tr('orders.dang_tai_don_hang')}
          </div>
        ) : !filtered?.length ? (
          <div className="flex flex-col items-center gap-4 rounded-xl bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">{tr('orders.chua_co_don_hang_nao')}</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              {statusFilter
                ? tr('orders.khong_co_don_hang_nao_o')
                : tr('orders.don_hang_sau_khi_dat_se')}
            </p>
          </div>
        ) : (
          filtered.map((order) => {
            // Cùng con số với trang chi tiết đơn và trợ lý AI (đã gồm phí vận chuyển, trừ giảm giá)
            const total = orderTotal(order);
            const shopName = (order.seller?.shop?.name ?? order.seller?.name);
            const shopId = order.sellerId;

            return (
              <div
                key={order.id}
                className="overflow-hidden rounded-xl bg-white border border-line shadow-[var(--shadow-card)] transition-all hover:border-accent/30 hover:shadow-md"
              >
                {/* Order Shop Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper-emit/40 px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-2">
                    <Store size={16} className="text-accent shrink-0" />
                    {shopId ? (
                      <Link
                        to={`/shop/${shopId}`}
                        className="text-sm font-bold text-ink hover:text-accent hover:underline transition-colors"
                      >
                        {shopName || tr('orders.gian_hang')}
                      </Link>
                    ) : (
                      <span className="text-sm font-bold text-ink">{shopName || tr('orders.gian_hang')}</span>
                    )}
                    <span className="rounded bg-accent/10 px-1.5 py-0.2 text-[10px] font-bold text-accent">
                      Shop
                    </span>
                    {shopId && (
                      <Link
                        to={`/chat?sellerId=${shopId}`}
                        className="ml-2 inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-0.5 text-xs font-semibold text-ink-soft hover:border-accent hover:text-accent transition-colors"
                      >
                        <MessageCircle size={12} />
                        <span>Chat</span>
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="tnum text-xs font-semibold text-ink-soft">#{order.id}</span>
                    <span className="text-line-strong">|</span>
                    <span className={clsx('badge', orderStatusClass(order.status))}>
                      {orderStatusLabel(order.status)}
                    </span>
                  </div>
                </div>

                {/* Items List */}
                <div
                  className="divide-y divide-line/60 cursor-pointer"
                  onClick={() => navigate(`/orders/${order.id}`)}
                >
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 p-4 sm:px-6 hover:bg-paper-emit/20 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-line bg-paper-emit">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.productName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center text-xs text-ink-soft">
                              {tr('orders.sp')}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-1 text-sm font-semibold text-ink">
                            {item.productName}
                          </p>
                          <p className="text-xs text-ink-soft">{tr('orders.phan_loai')} {item.skuValue}</p>
                          <p className="text-xs text-ink-soft">x{item.quantity}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="tnum text-sm font-bold text-accent">
                          {formatVND(item.price * item.quantity)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper-emit/20 px-4 py-3.5 sm:px-6">
                  <div className="text-xs text-ink-soft">
                    {tr('orders.ngay_dat_2')} {formatDateTime(order.createdAt)}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs text-ink-soft mr-2">
                        {tr('orders.tong_so_tien')}{order.items.length} {tr('orders.san_pham')}
                      </span>
                      <span className="tnum text-base font-bold text-accent">
                        {formatVND(total)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {order.status === 'PENDING_CONFIRMATION' && (
                        <button
                          type="button"
                          className="rounded-lg border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-soft hover:border-error hover:text-error transition-colors"
                          onClick={() => setCancelling(order)}
                        >
                          {tr('orders.huy_don')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-accent-strong transition-colors"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        {tr('orders.xem_chi_tiet')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {cancelling && (
        <BuyerCancelDialog orderId={cancelling.id} paidOnline={cancelling.paymentMethod !== 'COD'} onClose={() => setCancelling(null)} />
      )}
    </div>
  );
}
