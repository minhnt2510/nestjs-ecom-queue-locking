import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { RefreshCw, Search } from 'lucide-react';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { sellerOrderControllerUpdateStatus, useSellerOrderControllerSearch, useUserControllerFindAll } from '@/api/hooks';
import type { SellerOrderControllerSearchParams } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Pagination } from '@/components/common/Pagination';
import { formatDateTime, formatVND, orderStatusClass, orderStatusLabel } from '@/utils/format';
import { AdminOrderDetails } from '@/features/admin/components/orders/AdminOrderDetails';
import type { AdminOrder, AdminOrderAction, AdminOrderActionStatus } from '@/features/admin/components/orders/AdminOrderDetails';

type OrderStatus = NonNullable<SellerOrderControllerSearchParams['status']>;
type PaymentMethod = NonNullable<SellerOrderControllerSearchParams['paymentMethod']>;
type Filters = { q: string; from: string; to: string; shopId: string; paymentMethod: string };
const PAGE_SIZE = 20;
const STATUSES: OrderStatus[] = ['PENDING_CONFIRMATION', 'PENDING_PICKUP', 'PENDING_DELIVERY', 'DELIVERY_FAILED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'COD', label: 'COD' }, { value: 'VNPAY', label: 'VNPAY' }, { value: 'VIETQR', label: 'VietQR' },
];

function positiveInteger(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function validDate(value: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function filterError(filters: Filters) {
  if (!validDate(filters.from) || !validDate(filters.to)) return 'Ngày không hợp lệ. Vui lòng chọn lại khoảng ngày.';
  if (filters.from && filters.to && filters.from > filters.to) return 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.';
  if (filters.shopId && (positiveInteger(filters.shopId) === null || Number(filters.shopId) > 2147483647)) return 'Mã shop không hợp lệ. Vui lòng chọn lại shop.';
  if (filters.paymentMethod && !PAYMENT_METHODS.some((method) => method.value === filters.paymentMethod)) return 'Phương thức thanh toán không hợp lệ. Vui lòng chọn lại.';
  return '';
}

function OrderFilters({ initial, onApply, onReset }: {
  initial: Filters; onApply: (filters: Filters) => void; onReset: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const shopsQuery = useUserControllerFindAll({ query: {
    select: (response) => (response.data ?? []).filter((user) => user.role === 'SELLER'),
    staleTime: 60_000, retry: false,
  } });
  const shops = shopsQuery.data ?? [];
  const error = filterError(draft);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!error) onApply({ ...draft, q: draft.q.trim() });
  };
  return <form className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]" onSubmit={submit}>
    <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="block min-w-0 text-sm"><span className="mb-1.5 block font-medium">Tìm đơn hàng</span>
        <input className="input w-full" maxLength={100} value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} placeholder="Mã đơn, tên, email hoặc điện thoại" />
      </label>
      <label className="block min-w-0 text-sm"><span className="mb-1.5 block font-medium">Shop</span>
        <select className="input w-full" value={draft.shopId} onChange={(event) => setDraft({ ...draft, shopId: event.target.value })} disabled={shopsQuery.isPending}>
          <option value="">{shopsQuery.isPending ? 'Đang tải shop…' : 'Tất cả shop'}</option>
          {draft.shopId && !shops.some((shop) => String(shop.id) === draft.shopId) && <option value={draft.shopId}>Shop #{draft.shopId} · không có trong danh sách</option>}
          {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.shopName || shop.name} · #{shop.id}{shop.status === 'BLOCKED' ? ' (đã khóa)' : ''}</option>)}
        </select>
      </label>
      <label className="block min-w-0 text-sm"><span className="mb-1.5 block font-medium">Phương thức thanh toán</span>
        <select className="input w-full" value={draft.paymentMethod} onChange={(event) => setDraft({ ...draft, paymentMethod: event.target.value })}>
          <option value="">Tất cả phương thức</option>
          {draft.paymentMethod && !PAYMENT_METHODS.some((method) => method.value === draft.paymentMethod) && <option value={draft.paymentMethod}>Phương thức không hợp lệ</option>}
          {PAYMENT_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
        </select>
      </label>
      <label className="block text-sm"><span className="mb-1.5 block font-medium">Từ ngày</span>
        <input type="date" className="input w-full" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} aria-invalid={Boolean(error)} aria-describedby={error ? 'admin-orders-filter-error' : undefined} />
      </label>
      <label className="block text-sm"><span className="mb-1.5 block font-medium">Đến ngày</span>
        <input type="date" className="input w-full" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} aria-invalid={Boolean(error)} aria-describedby={error ? 'admin-orders-filter-error' : undefined} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={Boolean(error)}><Search size={15} aria-hidden /> Tìm kiếm</Button>
        <Button type="button" variant="ghost" onClick={() => { setDraft({ q: '', from: '', to: '', shopId: '', paymentMethod: '' }); onReset(); }}>Xóa lọc</Button>
      </div>
    </div>
    {shopsQuery.isError && <div role="alert" className="mt-3 text-sm text-error">Không tải được danh sách shop. Các bộ lọc khác vẫn sử dụng được. <button type="button" className="underline" onClick={() => void shopsQuery.refetch()}>Tải lại shop</button></div>}
    {error ? <p id="admin-orders-filter-error" role="alert" className="mt-3 text-sm text-error">{error}</p>
      : <p className="mt-3 text-xs text-ink-soft">Lọc theo ngày đặt hàng, tính trọn ngày theo giờ Việt Nam.</p>}
  </form>;
}

export function AdminOrdersPage() {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const filters: Filters = {
    q: (params.get('q') ?? '').slice(0, 100), from: params.get('from') ?? '', to: params.get('to') ?? '',
    shopId: params.get('shopId') ?? '', paymentMethod: params.get('paymentMethod') ?? '',
  };
  const paymentMethod = PAYMENT_METHODS.find((method) => method.value === filters.paymentMethod)?.value;
  const shopId = positiveInteger(filters.shopId);
  const status = STATUSES.find((item) => item === params.get('status'));
  const page = positiveInteger(params.get('page')) ?? 1;
  const detailId = positiveInteger(params.get('order'));
  const invalidFilters = filterError(filters);
  const [action, setAction] = useState<(AdminOrderAction & { id: number }) | null>(null);
  const [reason, setReason] = useState('');

  const query = useSellerOrderControllerSearch({
    ...(status ? { status } : {}), ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
    ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}),
    ...(shopId !== null ? { shopId } : {}), ...(paymentMethod ? { paymentMethod } : {}),
    page, limit: PAGE_SIZE,
  }, { query: { select: (response) => response.data, enabled: !invalidFilters && detailId === null, retry: false } });

  const updateParams = (values: Record<string, string | null>) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(values).forEach(([key, value]) => { if (value) next.set(key, value); else next.delete(key); });
      return next;
    });
  };

  const invalidateOrders = (id: number) => Promise.all([
    client.invalidateQueries({ queryKey: ['/seller/orders'] }),
    client.invalidateQueries({ queryKey: ['/seller/orders/search'] }),
    client.invalidateQueries({ queryKey: ['/seller/orders/' + id] }),
    client.invalidateQueries({ queryKey: ['/seller/orders/' + id + '/shipment'] }),
    client.invalidateQueries({ queryKey: ['GET', '/manage/admin/dashboard'] }),
  ]);

  const update = useMutation({
    mutationFn: ({ id, status: nextStatus, reason: why }: { id: number; status: AdminOrderActionStatus; reason: string }) =>
      sellerOrderControllerUpdateStatus(id, { status: nextStatus, reason: why }),
    onSuccess: async (_, variables) => {
      setAction(null);
      setReason('');
      toast.success('Đã cập nhật đơn hàng');
      await invalidateOrders(variables.id);
    },
    onError: (error, variables) => {
      toast.error(errorMessage(error));
      setAction(null);
      setReason('');
      // Re-read state after conflicts or an uncertain network result; never retry a mutation automatically.
      void invalidateOrders(variables.id);
    },
    retry: false,
  });

  const openAction = (order: AdminOrder, selected: AdminOrderAction) => {
    setReason('');
    setAction({ ...selected, id: order.id });
  };
  const data = query.data;
  const countAll = data ? Object.values(data.countsByStatus).reduce((sum, count) => sum + (count ?? 0), 0) : undefined;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return <div className="space-y-5 pb-8">
    {detailId !== null ? <AdminOrderDetails key={detailId} id={detailId} onBack={() => updateParams({ order: null })} onAction={openAction} busy={update.isPending} /> : <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Đơn hàng toàn sàn</h1><p className="mt-1 text-sm text-ink-soft">Theo dõi đơn của các shop, kiểm tra giao nhận và lịch sử xử lý.</p></div>
        <Button variant="ghost" loading={query.isFetching} disabled={Boolean(invalidFilters)} onClick={() => void query.refetch()}><RefreshCw size={15} aria-hidden /> Làm mới</Button>
      </div>
      <OrderFilters key={JSON.stringify(filters)} initial={filters}
        onApply={(value) => updateParams({ ...value, page: null })}
        onReset={() => updateParams({ q: null, from: null, to: null, shopId: null, paymentMethod: null, status: null, page: null })} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái đơn">
        <button type="button" className={clsx('btn btn--sm', !status ? 'btn--primary' : 'btn--ghost')} aria-pressed={!status}
          onClick={() => updateParams({ status: null, page: null })}>Tất cả{countAll !== undefined ? ' (' + countAll + ')' : ''}</button>
        {STATUSES.map((item) => <button key={item} type="button" className={clsx('btn btn--sm', status === item ? 'btn--primary' : 'btn--ghost')} aria-pressed={status === item}
          onClick={() => updateParams({ status: item, page: null })}>{orderStatusLabel(item)}{data ? ' (' + (data.countsByStatus[item] ?? 0) + ')' : ''}</button>)}
      </div>

      {invalidFilters ? <p role="alert" className="rounded-lg border border-accent/30 bg-white p-5 text-sm text-error">{invalidFilters}</p>
        : query.isPending ? <p role="status" className="rounded-lg bg-white p-8 text-center text-ink-soft">Đang tải đơn hàng…</p>
        : query.isError ? <div role="alert" className="rounded-lg border border-accent/30 bg-white p-6"><p className="text-sm text-error">Không tải được danh sách đơn. {errorMessage(query.error)}</p><Button className="mt-3" variant="ghost" onClick={() => void query.refetch()}>Thử lại</Button></div>
        : data ? <>
          <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-soft"><p>{data.total} đơn phù hợp · Trang {page}/{totalPages}</p>{query.isFetching && <p role="status">Đang cập nhật…</p>}</div>
          {!data.items.length ? <div className="rounded-lg bg-white p-8 text-center text-ink-soft"><p>Không có đơn phù hợp.</p>{page > 1 && <Button variant="ghost" className="mt-3" onClick={() => updateParams({ page: null })}>Về trang đầu</Button>}</div> : <>
            <div className="relative overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]" aria-busy={query.isFetching}>
              <table className="tbl w-full min-w-[840px]"><caption className="sr-only">Đơn hàng theo bộ lọc đang áp dụng</caption>
                <thead><tr><th>Đơn / shop</th><th>Khách hàng</th><th>Tổng tiền đơn</th><th>Phương thức</th><th>Trạng thái</th><th>Đặt lúc</th><th><span className="sr-only">Chi tiết</span></th></tr></thead>
                <tbody>{data.items.map((order) => <tr key={order.id}>
                  <td><button type="button" className="font-semibold text-accent underline" onClick={() => updateParams({ order: String(order.id) })}>#{order.id}</button><p className="mt-1 text-xs text-ink-soft">{order.seller?.shop?.name || (order.seller ? 'Shop #' + order.seller.id : 'Chưa xác định shop')}</p></td>
                  <td><p>{order.user?.name ?? order.shippingName ?? '—'}</p><p className="text-xs text-ink-soft">{order.user?.email ?? ''}</p></td>
                  <td className="tnum font-semibold">{typeof order.total === 'number' && Number.isFinite(order.total) ? formatVND(order.total) : 'Chưa có dữ liệu'}</td>
                  <td>{order.paymentMethod === 'VIETQR' ? 'VietQR' : order.paymentMethod || 'Chưa có dữ liệu'}</td>
                  <td><span className={clsx('badge', orderStatusClass(order.status))}>{orderStatusLabel(order.status)}</span></td>
                  <td className="text-xs">{formatDateTime(order.createdAt)}</td>
                  <td><Button variant="ghost" className="btn--sm whitespace-nowrap" onClick={() => updateParams({ order: String(order.id) })} aria-label={'Xem đơn #' + order.id}>Chi tiết</Button></td>
                </tr>)}</tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onPage={(value) => updateParams({ page: value === 1 ? null : String(value) })} />
          </>}
        </> : null}
    </>}

    {action && <Dialog open title={action.label + ' · Đơn #' + action.id} onClose={() => { if (!update.isPending) setAction(null); }}>
      <p className="mt-4 text-sm text-ink-soft">Thao tác sẽ được lưu vào lịch sử đơn hàng. Vui lòng ghi rõ lý do xử lý.</p>
      {(action.status === 'RETURNED' || action.status === 'CANCELLED') && <p className="mt-3 text-sm text-error">Áp dụng cho toàn bộ đơn. Đây không phải yêu cầu trả hàng một phần.</p>}
      <label className="mt-4 block text-sm font-medium">Lý do xử lý (bắt buộc)
        <textarea className="input mt-2 min-h-24 w-full" value={reason} maxLength={500} disabled={update.isPending} onChange={(event) => setReason(event.target.value)} />
      </label>
      <p className="mt-1 text-right text-xs text-ink-soft">{reason.length}/500</p>
      <div className="mt-5 flex gap-3"><Button variant="ghost" wide disabled={update.isPending} onClick={() => setAction(null)}>Quay lại</Button>
        <Button wide disabled={!reason.trim()} loading={update.isPending} onClick={() => update.mutate({ id: action.id, status: action.status, reason: reason.trim() })}>Xác nhận</Button></div>
    </Dialog>}
  </div>;
}
