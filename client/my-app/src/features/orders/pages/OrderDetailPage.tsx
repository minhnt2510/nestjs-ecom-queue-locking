import { useState } from 'react';
import { BuyerCancelDialog } from '@/features/orders/components/BuyerCancelDialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, MessageCircle, Store, X } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '@/features/auth/context/AuthContext';
import {
  buyerOrderControllerConfirmReceived,
  useBuyerOrderControllerFindOne,
  useShopSettingsControllerGetPublicSettings,
} from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { shipmentOf } from '@/features/orders/utils/shipment';
import { ProductImage } from '@/components/common/ProductImage';
import { OrderStatusTimeline } from '@/features/orders/components/OrderStatusTimeline';
import { ShipmentTracking } from '@/features/orders/components/shipment/ShipmentTracking';
import { ShipmentMap } from '@/features/orders/components/shipment/ShipmentMap';
import { OrderTotals } from '@/features/orders/components/OrderTotals';
import { BuyerReturnPanel } from '@/features/returns/components/BuyerReturnPanel';
import {
  formatDateTime,
  formatVND,
  orderStatusClass,
  orderStatusLabel,
} from '@/utils/format';
import { tr } from '@/lib/i18n';

/** productId đi kèm dòng đơn (API trả trong snapshot.sku); thiếu thì không hiện link đánh giá. */
function reviewProductId(item: object): number | undefined {
  return (item as { sku?: { productId?: number } }).sku?.productId;
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const orderQuery = useBuyerOrderControllerFindOne(orderId, {
    query: { select: (res) => res.data },
  });
  const [confirming, setConfirming] = useState(false);


  const confirmReceivedMutation = useMutation({
    mutationFn: () => buyerOrderControllerConfirmReceived(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/buyer/orders'] });
      toast.success(tr('orders.da_xac_nhan_nhan_hang_thanh'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const order = orderQuery.data;
  const shipment = order ? shipmentOf(order) : null;

  // Địa chỉ lấy hàng của shop → ghim xuất phát trên bản đồ theo dõi đơn.
  const shopId = order?.seller?.id ?? order?.sellerId ?? 0;
  const shopSettingsQuery = useShopSettingsControllerGetPublicSettings(shopId, {
    query: { enabled: shopId > 0, select: (res) => res.data, staleTime: 5 * 60_000, retry: false },
  });
  const shopSettings = shopSettingsQuery.data;
  const shopSettled = shopId <= 0 || !shopSettingsQuery.isPending;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-accent"
      >
        <ArrowLeft size={15} aria-hidden />
        {tr('orders.quay_lai_don_hang')}
      </Link>

      {orderQuery.isPending ? (
        <p className="mt-6 text-sm text-ink-soft">{tr('orders.dang_tai_don_hang')}</p>
      ) : orderQuery.isError ? (
        <p className="mt-6 text-sm text-ink-soft">
          {tr('orders.khong_tim_thay_don_hang_nay')}
        </p>
      ) : order ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="page-title">
                {tr('orders.don_hang')} <span className="text-accent">#{order.id}</span>
              </h1>
              <p className="mt-1 text-xs text-ink-soft">
                {tr('orders.tao_luc')} {formatDateTime(order.createdAt)} {tr('orders.cap_nhat')}{' '}
                {formatDateTime(order.updatedAt)}
              </p>
            </div>
            <span className={clsx('badge', orderStatusClass(order.status))}>
              {orderStatusLabel(order.status)}
            </span>
          </div>

          {/* timeline trạng thái */}
          <div className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <OrderStatusTimeline status={order.status} />
          </div>

          {/* GĐ3: bản đồ Google Maps theo dõi đơn + hành trình vận đơn */}
          {order.status !== 'CANCELLED' && (
            <div className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
              <h2 className="mb-3 border-b border-line pb-2 text-sm font-bold text-ink">
                {tr('orders.theo_doi_hanh_trinh_don_hang')}
              </h2>
              {shopSettled ? (
                <ShipmentMap
                  orderStatus={order.status}
                  orderCreatedAt={order.createdAt}
                  history={order.history}
                  shipment={shipment}
                  shopProvider={shopSettings?.shippingProvider}
                  origin={{
                    name: order.seller?.shop?.name || tr('orders.xuong_cua_shop'),
                    address: shopSettings?.pickupAddress,
                    provinceCode: shopSettings?.pickupProvinceCode,
                  }}
                  destination={{
                    name: order.shippingName || tr('orders.nguoi_nhan'),
                    address: order.shippingAddress,
                    provinceCode: order.shippingProvinceCode,
                  }}
                />
              ) : (
                <div className="h-[420px] animate-pulse rounded-xl bg-paper-emit" aria-label={tr('orders.dang_tai_ban_do')} />
              )}
              {shipment && shipment.status !== 'CANCELLED' && (
                <div className="mt-4">
                  <ShipmentTracking shipment={shipment} />
                </div>
              )}
            </div>
          )}

          {/* GĐ8: trả hàng một phần (đơn đã giao) */}
          {(order.status === 'DELIVERED' || order.status === 'RETURNED') && (
            <div className="mt-4">
              <BuyerReturnPanel orderId={orderId} />
            </div>
          )}

          {/* Shop Header */}
          {order.sellerId && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-accent/10 text-accent">
                  <Store size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-ink">
                      {(order.seller?.shop?.name ?? order.seller?.name) || tr('orders.gian_hang')}
                    </h3>
                    <span className="rounded bg-accent/10 px-1.5 py-0.2 text-[10px] font-bold text-accent">
                      Shop
                    </span>
                  </div>
                  <p className="text-xs text-ink-soft">{tr('orders.nguoi_ban_chiu_trach_nhiem_don')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {order.sellerId && (
                  <>
                    <Link
                      to={`/chat?sellerId=${order.sellerId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-accent hover:text-accent transition-colors shadow-xs"
                    >
                      <MessageCircle size={14} />
                      Chat Shop
                    </Link>
                    <Link
                      to={`/shop/${order.sellerId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent hover:bg-accent hover:text-white transition-colors"
                    >
                      <Store size={14} />
                      {tr('orders.vao_shop')}
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ledger */}
          <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
            {order.items.map((item, idx) => {
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-5 px-5 py-4 ${
                    idx > 0 ? 'border-t border-line' : ''
                  }`}
                >
                  <ProductImage
                    src={item.image ?? undefined}
                    alt={item.productName}
                    className="h-16 w-16 flex-shrink-0 rounded-md border border-line"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug text-ink">
                      {item.productName}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      <span className="tnum">{item.skuValue}</span>
                      {item.quantity > 1 && (
                        <span className="tnum ml-2 font-semibold text-ink">
                          × {item.quantity}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <p className="tnum text-sm font-bold text-ink">
                      {formatVND(item.price * item.quantity)}
                    </p>
                    {order.status === 'DELIVERED' && reviewProductId(item) && (
                      <Link
                        to={`/products/${reviewProductId(item)}#danh-gia`}
                        className="text-xs font-semibold text-accent hover:text-accent-strong"
                      >
                        {tr('orders.viet_danh_gia')}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="border-t border-line bg-paper-emit px-5 py-4">
              <OrderTotals order={order} />
            </div>
          </div>

          {/* thông tin giao hàng */}
          {order.shippingAddress && (
            <div className="mt-4 rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
              <h2 className="border-b border-line pb-2 text-sm font-bold text-ink">
                {tr('orders.thong_tin_giao_hang')}
              </h2>
              <dl className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">{tr('orders.nguoi_nhan')}</dt>
                  <dd className="font-semibold text-ink">
                    {order.shippingName || '—'}
                  </dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">{tr('orders.dien_thoai')}</dt>
                  <dd className="tnum text-ink">
                    {order.shippingPhone || '—'}
                  </dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-24 shrink-0 text-ink-soft">{tr('orders.dia_chi')}</dt>
                  <dd className="leading-relaxed text-ink">
                    {order.shippingAddress}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {order.status === 'PENDING_CONFIRMATION' && (
            <div className="mt-6 flex justify-end">
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                <X size={16} aria-hidden />
                {tr('orders.huy_don_hang_2')}
              </Button>
            </div>
          )}

          {order.status === 'PENDING_DELIVERY' && (
            <div className="mt-6 flex justify-end">
              <Button 
                onClick={() => confirmReceivedMutation.mutate()}
                loading={confirmReceivedMutation.isPending}
              >
                {tr('orders.da_nhan_duoc_hang')}
              </Button>
            </div>
          )}
          
          {confirming && (
            <BuyerCancelDialog orderId={order.id} paidOnline={order.paymentMethod !== 'COD'} onClose={() => setConfirming(false)} />
          )}
        </>
      ) : null}

      {orderQuery.isError && (
        <div className="mt-6 flex justify-end">
          <Button variant="ghost" onClick={() => navigate('/orders')}>
            {tr('orders.xem_danh_sach_don')}
          </Button>
        </div>
      )}
    </div>
  );
}
