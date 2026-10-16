import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import {
  Search,
  X,
  ShoppingBag,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  Truck,
  Box,
  RotateCcw,
  Ban,
  ChevronRight,
  PackageCheck,
  AlertTriangle,
  Printer,
  ClipboardList,
} from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import {
  areaControllerList,
  fulfillmentControllerBulk,
  fulfillmentControllerMetrics,
  fulfillmentControllerPrint,
  sellerOrderControllerUpdateStatus,
  useSellerOrderControllerSearch,
} from '../../api/hooks';
import type {
  FulfillmentControllerBulk200,
  FulfillmentControllerBulkBody,
  SellerOrderControllerSearchParams,
  SellerOrderControllerUpdateStatusBody,
} from '../../api/hooks';
import { printLabels, printPickList } from '../../components/seller/printOrders';
import { orderTotal } from '../../components/OrderTotals';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Pagination } from '../../components/Pagination';
import {
  formatDateTime,
  formatVND,
  orderStatusLabel,
} from '../../lib/format';

type OrderStatusValue = SellerOrderControllerUpdateStatusBody['status'];
type OrderTab = 'all' | NonNullable<SellerOrderControllerSearchParams['status']>;

const PAGE_SIZE = 20;

const TABS: { id: OrderTab; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'PENDING_CONFIRMATION', label: 'Chờ xác nhận' },
  { id: 'PENDING_PICKUP', label: 'Chờ lấy hàng' },
  { id: 'PENDING_DELIVERY', label: 'Đang giao' },
  { id: 'DELIVERY_FAILED', label: 'Giao thất bại' },
  { id: 'DELIVERED', label: 'Đã giao' },
  { id: 'CANCELLED', label: 'Đã hủy' },
  { id: 'RETURNED', label: 'Trả hàng' },
];

interface ManageOrder {
  id: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  shippingName?: string | null;
  shippingPhone?: string | null;
  shippingAddress?: string | null;
  user?: { id: number; name: string; email: string };
  totalAmount?: number | null;
  /** GĐ4.4: hạn xử lý đang áp. */
  sla?: { kind: 'CONFIRM' | 'HANDOVER'; deadline: string; state: 'OK' | 'SOON' | 'OVERDUE' } | null;
  snapshots: Array<{
    id: number;
    productName: string;
    skuValue: string;
    quantity: number;
    price: number;
    images: unknown;
  }>;
}

const NEXT_ACTIONS: Record<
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
        'mt-1 flex items-center gap-1 text-[11px] font-semibold',
        sla.state === 'OVERDUE' ? 'text-rose-700' : sla.state === 'SOON' ? 'text-amber-700' : 'text-ink-soft',
      )}
    >
      {sla.state !== 'OK' && <AlertTriangle size={11} aria-hidden />}
      {text}
    </span>
  );
}

type BulkAction = FulfillmentControllerBulkBody['action'];
const BULK_LABEL: Record<BulkAction, string> = {
  CONFIRM: 'Xác nhận',
  CREATE_SHIPMENT: 'Tạo vận đơn',
  CANCEL: 'Hủy',
};

function renderStatusBadge(status: string) {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200/80">
          <Clock size={12} className="text-blue-600 shrink-0" />
          Chờ xác nhận
        </span>
      );
    case 'PENDING_PICKUP':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300/80 shadow-2xs">
          <Box size={12} className="text-amber-700 shrink-0" />
          Chờ lấy hàng
        </span>
      );
    case 'PENDING_DELIVERY':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200/80">
          <Truck size={12} className="text-sky-600 shrink-0" />
          Đang giao
        </span>
      );
    case 'DELIVERED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80">
          <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
          Đã giao
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200/80">
          <Ban size={12} className="text-rose-600 shrink-0" />
          Đã hủy
        </span>
      );
    case 'DELIVERY_FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200/80">
          <AlertTriangle size={12} className="text-rose-600 shrink-0" />
          Giao thất bại
        </span>
      );
    case 'RETURNED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200/80">
          <RotateCcw size={12} className="text-purple-600 shrink-0" />
          Trả hàng
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold text-stone-600 bg-stone-100 border border-stone-200">
          {orderStatusLabel(status)}
        </span>
      );
  }
}

export function SellerOrdersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [tab, setTab] = useState<OrderTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  // Hủy / trả hàng bắt buộc nhập lý do trước khi gửi (Đ1.6).
  const [reasonAction, setReasonAction] = useState<{
    id: number;
    status: OrderStatusValue;
    label: string;
  } | null>(null);
  const [reason, setReason] = useState('');
  // GĐ4.1: chọn nhiều đơn trên trang hiện tại.
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkResult, setBulkResult] = useState<FulfillmentControllerBulk200 | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Lọc, tìm kiếm, phân trang và đếm theo trạng thái chạy ở server (Đ1.5).
  const ordersQuery = useSellerOrderControllerSearch(
    {
      ...(tab !== 'all' ? { status: tab } : {}),
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
      page,
      limit: PAGE_SIZE,
    },
    { query: { select: (res) => res.data, placeholderData: keepPreviousData } },
  );

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      status,
      reason: why,
    }: {
      id: number;
      status: OrderStatusValue;
      reason?: string;
    }) => sellerOrderControllerUpdateStatus(id, { status, ...(why ? { reason: why } : {}) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
      toast.success('Đã cập nhật trạng thái đơn hàng');
      setReasonAction(null);
      setReason('');
    },
    onError: (err) => {
      // 409: đơn vừa bị thao tác khác thay đổi → tải lại danh sách.
      queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
      toast.error(errorMessage(err));
    },
  });

  const orders = ordersQuery.data?.items ?? [];
  const total = ordersQuery.data?.total ?? 0;
  const counts = ordersQuery.data?.countsByStatus;
  const countAll = counts
    ? Object.values(counts).reduce((sum, n) => sum + n, 0)
    : 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filteredOrders = orders;

  const changeTab = (next: OrderTab) => {
    setTab(next);
    setPage(1);
  };
  // Đổi tab/trang/tìm kiếm thì bỏ chọn để không thao tác nhầm đơn đã khuất.
  useEffect(() => setSelected(new Set()), [tab, page, debouncedQuery]);

  // GĐ4.6: chỉ số vận hành 30 ngày.
  const metricsQuery = useQuery({
    queryKey: ['/seller/fulfillment/metrics', 30],
    queryFn: () => fulfillmentControllerMetrics({ days: 30 }).then((r) => r.data),
    staleTime: 60_000,
  });
  const metrics = metricsQuery.data;
  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: () => areaControllerList().then((r) => r.data),
    staleTime: 600_000,
  });

  const toggleOne = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pageIds = orders.map((o) => o.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const toggleAllOnPage = () => setSelected(allOnPage ? new Set() : new Set(pageIds));

  const bulkMutation = useMutation({
    mutationFn: (body: FulfillmentControllerBulkBody) => fulfillmentControllerBulk(body).then((r) => r.data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['/seller/orders/search'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/orders'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/fulfillment/metrics'] });
      setBulkCancelOpen(false);
      setBulkReason('');
      setSelected(new Set(res.results.filter((r) => !r.ok).map((r) => r.orderId)));
      if (res.failed === 0) toast.success(`${BULK_LABEL[res.action]}: xong ${res.succeeded} đơn`);
      else setBulkResult(res);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const runBulk = (action: BulkAction) => {
    if (action === 'CANCEL') {
      setBulkReason('');
      setBulkCancelOpen(true);
      return;
    }
    bulkMutation.mutate({ action, orderIds: [...selected] });
  };

  const printMutation = useMutation({
    mutationFn: (kind: 'labels' | 'pick') =>
      fulfillmentControllerPrint({ orderIds: [...selected] }).then((r) => ({ kind, data: r.data })),
    onSuccess: ({ kind, data }) => {
      if (kind === 'labels') printLabels(data, areas);
      else printPickList(data);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openDetail = (order: ManageOrder) => {
    navigate(`/seller/orders/${order.id}`);
  };

  const act = (orderId: number, status: OrderStatusValue, label: string) => {
    if (status === 'CANCELLED' || status === 'RETURNED') {
      setReason('');
      setReasonAction({ id: orderId, status, label });
      return;
    }
    updateMutation.mutate({ id: orderId, status });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
            <span className="inline-block h-5 w-2 rounded-full bg-accent" />
            Đơn hàng Cửa hàng
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            Xác nhận, giao hàng & kiểm soát trạng thái xử lý đơn chứa sản phẩm của bạn
          </p>
        </div>
      </div>

      {/* GĐ4.6: chỉ số vận hành */}
      {metrics && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              label: 'Tỉ lệ hủy do shop',
              value: `${metrics.shopCancelRate}%`,
              hint: `${metrics.shopCancelled}/${metrics.totalOrders} đơn trong 30 ngày (gồm tự hủy quá hạn)`,
              warn: metrics.shopCancelRate > 5,
            },
            {
              label: 'Tỉ lệ xử lý trễ',
              value: `${metrics.lateRate}%`,
              hint: `${metrics.lateOrders}/${metrics.handedOver} đơn xác nhận quá ${metrics.sla.confirmHours}h hoặc bàn giao quá ${metrics.sla.handoverHours}h`,
              warn: metrics.lateRate > 10,
            },
            {
              label: 'Thời gian xử lý TB',
              value: metrics.avgProcessingHours == null ? '—' : `${metrics.avgProcessingHours} giờ`,
              hint: 'Từ lúc đặt đến lúc bàn giao vận chuyển',
              warn: false,
            },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl border border-line bg-white p-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{m.label}</p>
              <p className={clsx('mt-1 text-2xl font-bold tabular-nums', m.warn ? 'text-rose-700' : 'text-ink')}>{m.value}</p>
              <p className="mt-1 text-[11px] text-ink-soft">{m.hint}</p>
            </div>
          ))}
        </div>
      )}

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
        {/* Filter Tabs & Search Header */}
        <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => changeTab(t.id)}
                className={clsx(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold transition-all',
                  tab === t.id
                    ? 'bg-accent text-white shadow-2xs'
                    : 'text-ink-soft hover:bg-white hover:text-ink',
                )}
              >
                {t.label} ({t.id === 'all' ? countAll : (counts?.[t.id] ?? 0)})
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-0 sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft shrink-0"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo Mã đơn, tên KH, email…"
              className="w-full h-8 rounded-xl border border-line bg-white py-1.5 pl-9 pr-8 text-xs font-medium text-ink placeholder:text-ink-soft outline-none focus:border-accent shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* GĐ4.1–4.3: thanh thao tác hàng loạt */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-amber-50/60 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-ink">Đã chọn {selected.size} đơn</span>
            {(['CONFIRM', 'CREATE_SHIPMENT'] as const).map((a) => (
              <button
                key={a}
                type="button"
                disabled={bulkMutation.isPending}
                onClick={() => runBulk(a)}
                className="rounded-lg bg-accent px-2.5 py-1 font-semibold text-white shadow-2xs hover:bg-accent-strong disabled:opacity-50"
              >
                {BULK_LABEL[a]}
              </button>
            ))}
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() => runBulk('CANCEL')}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              Hủy
            </button>
            <span className="mx-1 h-4 w-px bg-line" />
            <button
              type="button"
              disabled={printMutation.isPending}
              onClick={() => printMutation.mutate('labels')}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-semibold text-ink hover:bg-stone-50"
            >
              <Printer size={12} aria-hidden /> In nhãn
            </button>
            <button
              type="button"
              disabled={printMutation.isPending}
              onClick={() => printMutation.mutate('pick')}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 font-semibold text-ink hover:bg-stone-50"
            >
              <ClipboardList size={12} aria-hidden /> Danh sách soạn hàng
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-ink-soft hover:text-ink">
              Bỏ chọn
            </button>
          </div>
        )}

        {/* Orders Table */}
        {ordersQuery.isPending ? (
          <div className="p-12 text-center text-xs font-medium text-ink-soft">
            Đang tải danh sách đơn hàng…
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-ink-soft">
              <ShoppingBag size={24} />
            </div>
            <p className="text-sm font-bold text-ink">
              {searchQuery ? 'Không tìm thấy đơn hàng phù hợp' : 'Chưa có đơn hàng nào'}
            </p>
            <p className="max-w-xs text-xs text-ink-soft">
              {searchQuery
                ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc'
                : 'Khi khách hàng đặt mua sản phẩm của shop, các đơn hàng sẽ tự động xuất hiện tại đây.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-1 text-xs font-bold text-accent hover:underline"
              >
                Xóa tìm kiếm
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-stone-50/90 text-ink-soft/80 text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="w-8 py-3 pl-3.5">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả đơn trên trang"
                      checked={allOnPage}
                      onChange={toggleAllOnPage}
                    />
                  </th>
                  <th className="px-3.5 py-3 text-left font-semibold w-20">Mã đơn</th>
                  <th className="px-3.5 py-3 text-left font-semibold">Khách hàng</th>
                  <th className="px-3.5 py-3 text-left font-semibold w-36">Trạng thái</th>
                  <th className="px-3.5 py-3 text-center font-semibold w-24">Sản phẩm</th>
                  <th className="px-3.5 py-3 text-right font-semibold w-32">Tổng tiền</th>
                  <th className="px-3.5 py-3 text-left font-semibold w-36">Thời gian</th>
                  <th className="px-3.5 py-3 text-right font-semibold w-44">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {filteredOrders.map((order) => {
                  // Tổng đã lưu trên đơn (gồm giảm giá, phí ship); đơn cũ thì cộng lại dòng hàng.
                  const total = orderTotal(order);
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
                      className="transition-colors hover:bg-stone-50/60 cursor-pointer"
                      onClick={() => openDetail(order)}
                    >
                      <td className="py-3 pl-3.5 align-middle" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Chọn đơn #${order.id}`}
                          checked={selected.has(order.id)}
                          onChange={() => toggleOne(order.id)}
                        />
                      </td>
                      {/* Mã đơn */}
                      <td className="px-3.5 py-3 align-middle font-mono font-bold text-ink text-xs">
                        #{order.id}
                      </td>

                      {/* Khách hàng */}
                      <td className="px-3.5 py-3 align-middle">
                        <div className="min-w-0 max-w-[180px] sm:max-w-[220px]">
                          <p
                            className="font-semibold text-ink text-xs truncate"
                            title={order.user?.name}
                          >
                            {order.user?.name ?? 'Khách vãng lai'}
                          </p>
                          <p
                            className="text-[11px] text-ink-soft/70 font-mono truncate mt-0.5"
                            title={order.user?.email}
                          >
                            {order.user?.email ?? '—'}
                          </p>
                        </div>
                      </td>

                      {/* Trạng thái */}
                      <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                        {renderStatusBadge(order.status)}
                        {renderSla((order as ManageOrder).sla)}
                      </td>

                      {/* Số sản phẩm */}
                      <td className="px-3.5 py-3 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg text-xs font-medium text-ink-soft bg-stone-100 border border-stone-200/60 font-mono">
                          {itemCount} món
                        </span>
                      </td>

                      {/* Tổng tiền */}
                      <td className="px-3.5 py-3 align-middle text-right whitespace-nowrap">
                        <div className="font-bold text-accent text-xs tabular-nums">
                          {formatVND(total)}
                        </div>
                      </td>

                      {/* Thời gian */}
                      <td className="px-3.5 py-3 align-middle whitespace-nowrap text-[11px] text-ink-soft font-mono">
                        {formatDateTime(order.createdAt)}
                      </td>

                      {/* Thao tác */}
                      <td
                        className="px-3.5 py-3 align-middle text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {actions.map((action) => (
                            <button
                              key={action.status}
                              type="button"
                              disabled={pending}
                              className={clsx(
                                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all shadow-2xs',
                                action.danger
                                  ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'bg-accent text-white hover:bg-accent-strong',
                              )}
                              onClick={() => act(order.id, action.status, action.label)}
                            >
                              {action.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-soft hover:bg-stone-100 hover:text-ink transition-colors"
                            title="Xem chi tiết đơn"
                            onClick={() => openDetail(order)}
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Table Footer */}
        <div className="border-t border-line bg-stone-50/50 px-4 py-2.5 text-xs text-ink-soft flex items-center justify-between">
          <span>
            Hiển thị <strong className="text-ink">{filteredOrders.length}</strong> / {total} đơn hàng
          </span>
          <span className="text-[11px]">
            Tự động cập nhật dòng tiền và trạng thái giao hàng
          </span>
        </div>
      </div>

      {totalPages > 1 && (
        <Pagination page={page} totalPages={totalPages} onPage={setPage} />
      )}

      {bulkCancelOpen && (
        <Dialog open title={`Hủy ${selected.size} đơn`} onClose={() => setBulkCancelOpen(false)}>
          <p className="mt-3 text-sm text-ink-soft">Cùng một lý do cho tất cả đơn đã chọn; đơn không hủy được sẽ báo riêng.</p>
          <textarea
            className="input mt-4 min-h-24"
            value={bulkReason}
            maxLength={300}
            onChange={(e) => setBulkReason(e.target.value)}
            placeholder="Lý do (bắt buộc)"
            autoFocus
          />
          <div className="mt-6 flex gap-3">
            <Button variant="ghost" wide onClick={() => setBulkCancelOpen(false)}>
              Quay lại
            </Button>
            <Button
              wide
              disabled={!bulkReason.trim()}
              loading={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate({ action: 'CANCEL', orderIds: [...selected], reason: bulkReason.trim() })}
            >
              Hủy các đơn
            </Button>
          </div>
        </Dialog>
      )}

      {bulkResult && (
        <Dialog open title={`${BULK_LABEL[bulkResult.action]}: ${bulkResult.succeeded} xong, ${bulkResult.failed} lỗi`} onClose={() => setBulkResult(null)}>
          <p className="mt-3 text-sm text-ink-soft">Các đơn lỗi vẫn đang được chọn để bạn xử lý lại.</p>
          <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto text-sm">
            {bulkResult.results
              .filter((r) => !r.ok)
              .map((r) => (
                <li key={r.orderId} className="rounded-lg bg-rose-50 px-3 py-2">
                  <span className="font-mono font-bold">#{r.orderId}</span> — {r.error}
                </li>
              ))}
          </ul>
          <div className="mt-6">
            <Button wide onClick={() => setBulkResult(null)}>
              Đóng
            </Button>
          </div>
        </Dialog>
      )}

      {reasonAction && (
        <Dialog
          open
          title={`${reasonAction.label} đơn #${reasonAction.id}`}
          onClose={() => setReasonAction(null)}
        >
          <p className="mt-3 text-sm text-ink-soft">
            Lý do được lưu vào lịch sử đơn và gửi cho người mua.
          </p>
          <textarea
            className="input mt-4 min-h-24"
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lý do (bắt buộc)"
            autoFocus
          />
          <div className="mt-6 flex gap-3">
            <Button variant="ghost" wide onClick={() => setReasonAction(null)}>
              Quay lại
            </Button>
            <Button
              wide
              disabled={!reason.trim()}
              loading={updateMutation.isPending}
              onClick={() =>
                updateMutation.mutate({
                  id: reasonAction.id,
                  status: reasonAction.status,
                  reason: reason.trim(),
                })
              }
            >
              Xác nhận
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
