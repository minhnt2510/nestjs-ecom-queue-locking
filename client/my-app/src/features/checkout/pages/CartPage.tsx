import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  BadgePercent,
  Lock,
  MapPin,
  Minus,
  Plus,
  Trash2,
  Zap,
  Store,
  MessageCircle,
  X,
  Truck,
} from 'lucide-react';
import clsx from 'clsx';
import axios from 'axios';
import { errorMessage, useAuth } from '@/features/auth/context/AuthContext';
import {
  areaControllerList,
  buyerOrderControllerCreate,
  cartControllerAddItem,
  cartControllerQuote,
  getCartControllerGetCartQueryKey,
  productControllerFindById,
  useAddressControllerFindAll,
} from '@/api/hooks';
import { useCart, type CartItemView } from '@/features/checkout/hooks/useCart';
import { Button } from '@/components/ui/Button';
import { ProductImage } from '@/components/common/ProductImage';
import { formatVND } from '@/utils/format';
import { getCartItemImage, unitPrice, offerText } from "@/features/checkout/utils/cartPricing";
import { ShopVouchers } from "@/features/checkout/components/ShopVouchers";
import { tr } from '@/lib/i18n';

function newCheckoutKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function CartPage() {
  const { status, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const authenticated = status === 'authenticated';

  const { groups, items, isPending, updateItem, removeItem } = useCart();

  // chọn sản phẩm để đặt — mặc định chọn tất cả
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  // Địa chỉ gần nhất được nhớ THEO TỪNG TÀI KHOẢN (trước đây dùng chung cả trình duyệt → lộ địa chỉ người khác).
  const [shippingAddress, setShippingAddress] = useState('');
  // GĐ3: tỉnh/thành nhận hàng (34 đơn vị) — quyết định phí ship theo vùng.
  const [shippingProvinceCode, setShippingProvinceCode] = useState('');
  const prefilledFor = useRef<number | null>(null);
  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: () => areaControllerList().then((r) => r.data),
    staleTime: 600_000,
  });
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  // GĐ2: mỗi shop tối đa 1 voucher giảm giá + 1 voucher freeship; server kiểm và báo lỗi từng mã.
  const [voucherCodes, setVoucherCodes] = useState<string[]>(() => {
    const v = searchParams.get('voucher')?.toUpperCase();
    return v ? [v] : [];
  });
  const [voucherInput, setVoucherInput] = useState('');
  const addCode = (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) {
      toast.error('Mã giảm giá không hợp lệ (4-20 ký tự chữ và số)');
      return;
    }
    setVoucherCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
  };
  const removeCode = (code: string) => setVoucherCodes((prev) => prev.filter((c) => c !== code));
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'VNPAY' | 'VIETQR'>('COD');
  // GĐ1.13: khóa chống đặt lặp cho một lần checkout; gửi lại cùng khóa thì server trả đơn đã tạo.
  const [checkoutKey, setCheckoutKey] = useState(newCheckoutKey);

  const hasAddedTargetRef = useRef(false);
  useEffect(() => {
    const v = searchParams.get('voucher');
    if (v) {
      const code = v.toUpperCase();
      setVoucherCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
      toast.info(`Đã tự động điền mã giảm giá thỏa thuận: ${code}`);
    }

    const targetPid = searchParams.get('productId') ? Number(searchParams.get('productId')) : null;
    if (!targetPid || hasAddedTargetRef.current || isPending || !authenticated) return;

    const exists = items.some((i) => i.sku.product.id === targetPid);
    if (!exists) {
      hasAddedTargetRef.current = true;
      productControllerFindById(targetPid)
        .then((res) => {
          const sku = res.data.skus?.[0];
          if (sku) {
            cartControllerAddItem({ skuId: sku.id, quantity: 1 })
              .then(() => {
                queryClient.invalidateQueries({ queryKey: getCartControllerGetCartQueryKey() });
                toast.success(tr('checkout.da_them_san_pham_thoa_thuan'));
              })
              .catch(() => {});
          }
        })
        .catch(() => {});
    }
  }, [searchParams, items, isPending, authenticated, queryClient]);

  const { data: addressesRes } = useAddressControllerFindAll({
    query: { enabled: authenticated },
  });
  const addresses = useMemo(() => addressesRes?.data ?? [], [addressesRes]);

  const isSeller = user?.role === 'SELLER';

  // Tự động nhận diện mã tỉnh/thành nếu dữ liệu địa chỉ cũ chưa có provinceCode
  const resolveProvinceCode = useCallback((addr: { provinceCode?: string | null; province?: string | null; detail?: string | null; address?: string | null }) => {
    if (addr.provinceCode) return addr.provinceCode;
    const text = `${addr.province ?? ''} ${addr.detail ?? ''} ${addr.address ?? ''}`.toLowerCase();
    if (!text.trim()) return '';
    const match = areas.find((a) => text.includes(a.name.toLowerCase()) || a.name.toLowerCase().includes(text.trim()));
    if (match) return match.code;
    if (text.includes('hồ chí minh') || text.includes('hcm') || text.includes('sài gòn')) return 'HO_CHI_MINH';
    if (text.includes('hà nội') || text.includes('hn')) return 'HA_NOI';
    if (text.includes('đà nẵng')) return 'DA_NANG';
    if (text.includes('lâm đồng') || text.includes('đà lạt')) return 'LAM_DONG';
    return '';
  }, [areas]);

  // Điền sẵn thông tin nhận hàng một lần cho mỗi tài khoản: địa chỉ người này dùng lần trước,
  // nếu chưa có thì địa chỉ mặc định trong sổ địa chỉ. Không bao giờ lấy dữ liệu của tài khoản khác.
  useEffect(() => {
    if (isSeller || !user || prefilledFor.current === user.id || !addressesRes) return;
    prefilledFor.current = user.id;
    try {
      localStorage.removeItem('lastShippingAddress');
      localStorage.removeItem('lastShippingProvince');
    } catch {
      /* bỏ qua */
    }
    let saved: { name?: string; phone?: string; address?: string; provinceCode?: string } | null;
    try {
      saved = JSON.parse(localStorage.getItem(`lastShipping:${user.id}`) || 'null');
    } catch {
      saved = null;
    }
    const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
    if (saved?.address) {
      setShippingName(saved.name || user.name || '');
      setShippingPhone(saved.phone || user.phone || '');
      setShippingAddress(saved.address);
      const code = saved.provinceCode || resolveProvinceCode({ address: saved.address });
      setShippingProvinceCode(code);
    } else if (defaultAddr) {
      setShippingName(defaultAddr.fullName);
      setShippingPhone(defaultAddr.phone);
      setShippingAddress(`${defaultAddr.detail}, ${defaultAddr.ward}, ${defaultAddr.district}, ${defaultAddr.province}`);
      const code = defaultAddr.provinceCode || resolveProvinceCode(defaultAddr);
      setShippingProvinceCode(code);
    } else {
      setShippingName(user.name || '');
      setShippingPhone(user.phone || '');
    }
  }, [isSeller, user, addresses, addressesRes, resolveProvinceCode]);

  // Nếu đã có địa chỉ giao hàng mà mã tỉnh chưa có, tự động dò tìm theo danh sách tỉnh/thành
  useEffect(() => {
    if (!shippingProvinceCode && shippingAddress && areas.length > 0) {
      const code = resolveProvinceCode({ address: shippingAddress });
      if (code) {
        setShippingProvinceCode(code);
        setShippingError(null);
      }
    }
  }, [shippingAddress, shippingProvinceCode, areas, resolveProvinceCode]);

  useEffect(() => {
    if (!user || prefilledFor.current !== user.id || !shippingAddress) return;
    try {
      localStorage.setItem(
        `lastShipping:${user.id}`,
        JSON.stringify({ name: shippingName, phone: shippingPhone, address: shippingAddress, provinceCode: shippingProvinceCode }),
      );
    } catch {
      /* bỏ qua */
    }
  }, [user, shippingName, shippingPhone, shippingAddress, shippingProvinceCode]);

  // đồng bộ lựa chọn khi giỏ thay đổi (thêm/xóa/đăng nhập)
  useEffect(() => {
    setSelected((prev) => {
      const valid = new Set(items.map((i) => i.id));
      let changed = false;
      const next = new Set<number>();
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
        else changed = true;
      }
      if (prev.size === 0 && items.length > 0) {
        items.forEach((i) => next.add(i.id));
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [items]);

  const selectedItems = useMemo(
    () => items.filter((i) => selected.has(i.id)),
    [items, selected],
  );
  const selectedCount = selectedItems.reduce((s, i) => s + i.quantity, 0);
  const selectedOriginal = selectedItems.reduce(
    (s, i) => s + i.quantity * i.sku.price,
    0,
  );
  const selectedTotal = selectedItems.reduce(
    (s, i) => s + i.quantity * unitPrice(i),
    0,
  );
  const selectedDiscount = selectedOriginal - selectedTotal;
  const allSelected = items.length > 0 && selected.size === items.length;

  // GĐ2: báo giá từ server (cùng cách tính với lúc đặt hàng). Khóa gồm số lượng để tính lại khi đổi giỏ.
  const selectedKey = selectedItems.map((i) => `${i.id}x${i.quantity}`).join(',');
  const quoteQuery = useQuery({
    queryKey: ['/cart/quote', selectedKey, voucherCodes.join(','), shippingProvinceCode],
    queryFn: () =>
      cartControllerQuote({
        cartItemIds: selectedItems.map((i) => i.id),
        voucherCodes,
        shippingProvinceCode: shippingProvinceCode || undefined,
      }).then((r) => r.data),
    enabled: authenticated && !isSeller && selectedItems.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });
  const quote = authenticated && selectedItems.length > 0 ? quoteQuery.data : undefined;
  const quoteLine = (id: number) => quote?.lines.find((l) => l.key === id);
  // Mã người mua nhập tay không thuộc shop nào trong giỏ (hoặc không tồn tại).
  const orphanErrors = (quote?.voucherErrors ?? []).filter((e) => !(quote?.offers ?? []).some((o) => o.code === e.code));

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (groupItems: CartItemView[]) => {
    const ids = groupItems.map((i) => i.id);
    const allInGroup = ids.every((id) => selected.has(id));
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (allInGroup ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set<number>();
      if (prev.size !== items.length) {
        items.forEach((i) => next.add(i.id));
      }
      return next;
    });
  };

  const orderMutation = useMutation({
    mutationFn: (cartItemIds: number[]) =>
      buyerOrderControllerCreate({
        cartItemIds,
        voucherCodes,
        expectedTotal: quote?.totals.total,
        shippingName: shippingName.trim() || undefined,
        shippingPhone: shippingPhone.trim() || undefined,
        shippingAddress: shippingAddress.trim() || undefined,
        shippingProvinceCode,
        requestKey: checkoutKey,
      }),
    onSuccess: ({ data }) => {
      setCheckoutKey(newCheckoutKey());
      queryClient.invalidateQueries({ queryKey: ['/cart'] });
      queryClient.invalidateQueries({ queryKey: ['/buyer/orders'] });
      const ids = data.orders.map((o) => o.id);
      toast.success(ids.length > 1 ? tr('checkout.da_tao_don_hang_theo_tung', { length: ids.length }) : tr('checkout.da_tao_don_hang'));
      navigate(`/checkout/success?orders=${ids.join(',')}`);
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      // Giá đổi / hết suất / hết lượt: lấy báo giá mới để người mua xem lại.
      queryClient.invalidateQueries({ queryKey: ['/cart/quote'] });
    },
  });

  // Thanh toán trực tuyến: VNPAY (mở cổng) hoặc VietQR (chuyển khoản vào tài khoản sàn, SePay tự xác nhận).
  // Hai cách cùng giữ hàng 15 phút và cùng trang theo dõi /payments/:id.
  const vnpayMutation = useMutation({
    mutationFn: ({ cartItemIds, provider }: { cartItemIds: number[]; provider: 'vnpay' | 'vietqr' }) => axios.post<{ id: number }>(`/buyer/payments/${provider}`, {
      cartItemIds,
      voucherCodes,
      expectedTotal: quote?.totals.total,
      shippingName: shippingName.trim(),
      shippingPhone: shippingPhone.trim(),
      shippingAddress: shippingAddress.trim(),
      shippingProvinceCode,
    }),
    onSuccess: ({ data }) => {
      navigate(`/payments/${data.id}`);
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      queryClient.invalidateQueries({ queryKey: ['/cart/quote'] });
    },
  });

  const step = (item: CartItemView, delta: number) => {
    const next = Math.min(Math.max(item.quantity + delta, 1), item.sku.stock);
    if (next !== item.quantity) {
      updateItem(item.id, next);
    }
  };

  const checkout = () => {
    // Chặn nhấn lặp khi yêu cầu trước chưa trả về (server còn khóa theo người mua).
    if (orderMutation.isPending || vnpayMutation.isPending) return;
    if (!authenticated) {
      navigate('/login', {
        state: { from: location.pathname },
      });
      return;
    }
    if (selectedItems.length === 0) {
      setShippingError(tr('checkout.vui_long_chon_it_nhat_mot'));
      return;
    }
    if (!shippingName.trim() || !shippingPhone.trim() || !shippingAddress.trim()) {
      setShippingError(tr('checkout.vui_long_dien_day_du_ten'));
      return;
    }
    if (!shippingProvinceCode) {
      setShippingError(tr('checkout.vui_long_chon_tinh_thanh_nhan'));
      return;
    }
    if (shippingPhone.trim().length < 8) {
      setShippingError(tr('checkout.so_dien_thoai_phai_co_it'));
      return;
    }
    if (shippingAddress.trim().length < 5) {
      setShippingError(tr('checkout.dia_chi_giao_hang_qua_ngan'));
      return;
    }
    if (quote && quote.voucherErrors.length > 0) {
      setShippingError(tr('checkout.ma_bo_ma_nay_hoac_chon', { code: quote.voucherErrors[0].code, reason: quote.voucherErrors[0].reason }));
      return;
    }
    if (authenticated && quoteQuery.isFetching) {
      setShippingError(tr('checkout.dang_tinh_lai_gia_vui_long'));
      return;
    }
    // Không có báo giá thì người mua chưa thấy phí ship: không cho đặt (tránh gửi đơn không kèm tổng kiểm tra).
    if (authenticated && !quote) {
      setShippingError(tr('checkout.chua_tinh_duoc_gia_va_phi'));
      return;
    }
    setShippingError(null);
    const cartItemIds = selectedItems.map((item) => item.id);
    if (paymentMethod === 'VNPAY' || paymentMethod === 'VIETQR') {
      vnpayMutation.mutate({ cartItemIds, provider: paymentMethod === 'VNPAY' ? 'vnpay' : 'vietqr' });
      return;
    }
    orderMutation.mutate(cartItemIds);
  };

  // Seller không được phép vào giỏ hàng và đặt mua hàng trên sàn
  if (isSeller) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-gold/30 bg-gold-soft/70 p-8 shadow-sm">
          <h2 className="mt-4 text-lg font-bold text-gold-strong">{tr('checkout.tai_khoan_nguoi_ban_seller')}</h2>
          <p className="mt-2 text-sm text-gold-strong leading-relaxed">
            {tr('checkout.theo_quy_dinh_nghiep_vu_tai')}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/seller"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-strong transition-colors"
            >
              {tr('checkout.ve_kenh_nguoi_ban')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">{tr('checkout.gio_hang')}</h1>
        <span className="text-sm text-ink-soft">
          {items.length > 0 ? tr('checkout.muc', { length: items.length }) : ''}
        </span>
        <Link
          to="/store"
          className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-opacity hover:opacity-80"
        >
          <ArrowLeft size={15} aria-hidden />
          {tr('checkout.tiep_tuc_mua_sam')}
        </Link>
      </div>

      {!authenticated && items.length > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-gold-soft px-4 py-2.5 text-xs font-medium text-ink">
          <Lock size={13} aria-hidden />
          {tr('checkout.ban_dang_xem_gio_hang_tam')}
        </p>
      )}

      {isPending ? (
        <p className="mt-6 text-sm text-ink-soft">{tr('checkout.dang_tai_gio_hang')}</p>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-24 text-center shadow-[var(--shadow-card)]">
          <p className="text-base font-bold text-ink">{tr('checkout.gio_hang_dang_trong')}</p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            {tr('checkout.chua_co_san_pham_nao_trong')}
          </p>
          <Link
            to="/store"
            className="mt-1 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
          >
            {tr('checkout.mua_sam_ngay')}
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col gap-4">
            {groups.map((group) => {
              const groupIds = group.items.map((i) => i.id);
              const groupAll = groupIds.every((id) => selected.has(id));
              return (
                <section
                  key={group.shopId}
                  className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]"
                >
                  <header className="flex items-center justify-between border-b border-line px-4 py-3 bg-paper-emit/50">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-accent rounded cursor-pointer"
                        checked={groupAll}
                        onChange={() => toggleGroup(group.items)}
                        aria-label={tr('checkout.chon_toan_bo', { v: group.shopName || tr('checkout.cua_hang_2') })}
                      />
                      <div className="flex items-center gap-1.5">
                        <Store size={15} className="text-accent shrink-0" />
                        {group.shopId > 0 ? (
                          <Link
                            to={`/shop/${group.shopId}`}
                            className="text-sm font-bold text-ink hover:text-accent hover:underline transition-colors"
                          >
                            {group.shopName || tr('checkout.gian_hang')}
                          </Link>
                        ) : (
                          <h2 className="text-sm font-bold text-ink">
                            {group.shopName || tr('checkout.gian_hang')}
                          </h2>
                        )}
                        <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                          Shop
                        </span>
                        {(() => {
                          const sq = quote?.shipping?.shops?.find((s) => s.shopId === group.shopId);
                          const fromArea = areas.find((a) => a.code === sq?.fromProvinceCode);
                          if (!fromArea && !sq?.fromProvinceCode) return null;
                          return (
                            <span className="inline-flex items-center gap-1 rounded bg-paper-emit px-2 py-0.5 text-[10px] font-medium text-ink-soft border border-line">
                              <MapPin size={10} className="text-accent" />
                              {tr('checkout.kho')} {fromArea?.name || sq?.fromProvinceCode}
                              {sq?.fee ? ` · Ship: ${formatVND(sq.fee)}` : ''}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-ink-soft hidden sm:inline">
                        {group.items.length} {tr('checkout.muc_2')}
                      </span>
                      {group.shopId > 0 && (
                        <Link
                          to={`/chat?sellerId=${group.shopId}`}
                          className="flex items-center gap-1 font-semibold text-accent hover:underline text-xs bg-white px-2.5 py-1 rounded border border-accent/20 shadow-xs"
                        >
                          <MessageCircle size={13} />
                          <span>Chat shop</span>
                        </Link>
                      )}
                    </div>
                  </header>

                  {/* ledger header */}
                  <div className="hidden grid-cols-[32px_minmax(0,1fr)_110px_130px_110px_44px] items-center gap-3 border-b border-line bg-paper-emit px-4 py-2 text-xs font-semibold text-ink-soft md:grid">
                    <span aria-hidden />
                    <span>{tr('checkout.san_pham')}</span>
                    <span className="text-right">{tr('checkout.don_gia')}</span>
                    <span className="text-center">{tr('checkout.so_luong')}</span>
                    <span className="text-right">{tr('checkout.thanh_tien')}</span>
                    <span aria-hidden />
                  </div>

                  {group.items.map((item, idx) => {
                    const productName = item.sku.product.name;
                    const brandName = item.sku.product.brand?.name;
                    const ql = quoteLine(item.id);
                    const finalPrice = ql ? ql.unitPrice : unitPrice(item);
                    const lineTotal = item.quantity * finalPrice;
                    const isFlash = ql?.priceSource === 'FLASH_SALE';
                    const percentOff = ql
                      ? ql.basePrice > 0 && ql.unitPrice < ql.basePrice
                        ? Math.round((1 - ql.unitPrice / ql.basePrice) * 100)
                        : 0
                      : (item.promotionPercent ?? 0);
                    const atMax = item.quantity >= item.sku.stock;
                    const checked = selected.has(item.id);
                    return (
                      <div
                        key={item.id}
                        className={clsx(
                          'grid grid-cols-1 items-center gap-3 px-4 py-4 md:grid-cols-[32px_minmax(0,1fr)_110px_130px_110px_44px]',
                          idx > 0 ? 'border-t border-line' : '',
                          !checked && 'opacity-55',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-accent"
                          checked={checked}
                          onChange={() => toggle(item.id)}
                          aria-label={tr('checkout.chon', { v: productName ?? item.sku.value })}
                        />
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={getCartItemImage(item)}
                            alt={productName ?? item.sku.value}
                            className="h-16 w-16 flex-shrink-0 rounded-md border border-line object-cover"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/products/${item.sku.product.id}`}
                              className="line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors hover:text-accent"
                            >
                              {productName ?? item.sku.product.name}
                            </Link>
                            <p className="mt-1 text-xs text-ink-soft">
                              {brandName ? `${brandName} · ` : ''}
                              <span className="tnum">{item.sku.value}</span>
                            </p>
                            {isFlash && (
                              <p className="mt-1 inline-flex items-center gap-1 rounded-sm bg-error/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-error">
                                <Zap size={10} aria-hidden /> Flash sale
                              </p>
                            )}
                            {ql?.flashNotice && (
                              <p className="mt-1 text-xs font-medium text-error">
                                {ql.flashNotice.available > 0
                                  ? tr('checkout.chi_con_suat_gia_sale_giam', { available: ql.flashNotice.available, v: formatVND(ql.flashNotice.salePrice), available2: ql.flashNotice.available })
                                  : tr('checkout.da_het_suat_gia_sale_dang', { v: formatVND(ql.flashNotice.salePrice) })}
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="tnum text-left text-sm md:text-right">
                          {percentOff > 0 ? (
                            <span className="inline-flex flex-col items-start gap-0.5 md:items-end">
                              <span className="flex items-center gap-1">
                                <s className="text-ink-soft">{formatVND(item.sku.price)}</s>
                                <span className="rounded-sm bg-error/10 px-1 py-px text-[10px] font-bold text-error">
                                  {isFlash ? <Zap size={9} className="mr-0.5 inline" aria-hidden /> : null}-{percentOff}%
                                </span>
                              </span>
                              <span className="font-semibold text-accent">
                                {formatVND(finalPrice)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-ink-soft">{formatVND(item.sku.price)}</span>
                          )}
                        </p>

                        <div className="flex items-center justify-start md:justify-center">
                          <div className="flex items-center rounded-md border border-line-strong">
                            <button
                              className="grid h-8 w-8 place-items-center text-ink transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={item.quantity <= 1}
                              onClick={() => step(item, -1)}
                              aria-label={tr('checkout.giam_so_luong')}
                            >
                              <Minus size={13} aria-hidden />
                            </button>
                            <span className="tnum grid h-8 w-10 place-items-center border-x border-line-strong text-sm font-semibold text-ink">
                              {item.quantity}
                            </span>
                            <button
                              className="grid h-8 w-8 place-items-center text-ink transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={atMax}
                              onClick={() => step(item, 1)}
                              aria-label={tr('checkout.tang_so_luong')}
                            >
                              <Plus size={13} aria-hidden />
                            </button>
                          </div>
                        </div>

                        <p className="tnum text-left text-sm font-bold text-accent md:text-right">
                          {formatVND(lineTotal)}
                        </p>

                        <div className="flex justify-end">
                          <button
                            className="grid h-8 w-8 place-items-center rounded-md text-ink-soft transition-colors hover:bg-paper-emit hover:text-error"
                            onClick={() => removeItem(item.id)}
                            aria-label={tr('checkout.xoa_khoi_gio')}
                          >
                            <Trash2 size={15} aria-hidden />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {authenticated && (
                    <ShopVouchers shopId={group.shopId} quote={quote} codes={voucherCodes} onAdd={addCode} onRemove={removeCode} />
                  )}
                </section>
              );
            })}

            <label className="flex cursor-pointer items-center gap-2.5 self-start rounded-md bg-white px-4 py-2.5 text-sm font-medium text-ink shadow-[var(--shadow-card)]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={allSelected}
                onChange={toggleAll}
              />
              {tr('checkout.chon_tat_ca')}{items.length})
            </label>
          </div>

          <aside className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)] lg:sticky lg:top-24">
            <h2 className="text-sm font-bold text-ink">{tr('checkout.tom_tat_don_hang')}</h2>

            {/* thông tin giao hàng */}
            {authenticated && items.length > 0 && (
              <div className="mt-3.5 border-t border-line pt-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <MapPin size={13} aria-hidden />
                  {tr('checkout.thong_tin_giao_hang')}
                </p>
                {addresses.length > 0 && (
                  <div className="mt-2.5 mb-2.5">
                    <select
                      className="input w-full cursor-pointer text-xs font-medium text-ink bg-paper-emit border-line"
                      onChange={(e) => {
                        const addr = addresses.find(a => a.id.toString() === e.target.value);
                        if (addr) {
                          setShippingName(addr.fullName);
                          setShippingPhone(addr.phone);
                          setShippingAddress(`${addr.detail}, ${addr.ward}, ${addr.district}, ${addr.province}`);
                          const pCode = addr.provinceCode || resolveProvinceCode(addr);
                          if (pCode) {
                            setShippingProvinceCode(pCode);
                            setShippingError(null);
                          }
                        }
                      }}
                      defaultValue=""
                    >
                      <option value="" disabled>{tr('checkout.chon_dia_chi_da_luu')}</option>
                      {addresses.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.fullName} - {a.phone} ({a.detail}, {a.ward}, {a.district}, {a.province})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="mt-2 flex flex-col gap-2">
                  <input
                    className="input text-xs"
                    placeholder={tr('checkout.ten_nguoi_nhan')}
                    value={shippingName}
                    onChange={(e) => setShippingName(e.target.value)}
                    aria-label={tr('checkout.ten_nguoi_nhan_2')}
                  />
                  <input
                    className="input text-xs"
                    placeholder={tr('checkout.so_dien_thoai')}
                    type="tel"
                    value={shippingPhone}
                    onChange={(e) => setShippingPhone(e.target.value)}
                    aria-label={tr('checkout.so_dien_thoai_nguoi_nhan')}
                  />
                  <select
                    className="input w-full cursor-pointer text-xs"
                    value={shippingProvinceCode}
                    onChange={(e) => {
                      setShippingProvinceCode(e.target.value);
                      setShippingError(null);
                    }}
                    aria-label={tr('checkout.tinh_thanh_nhan_hang')}
                  >
                    <option value="">{tr('checkout.tinh_thanh_nhan_hang_2')}</option>
                    {areas.map((a) => (
                      <option key={a.code} value={a.code}>{a.name}</option>
                    ))}
                  </select>
                  <textarea
                    className="input min-h-14 w-full resize-y text-xs"
                    placeholder={tr('checkout.dia_chi_nhan_hang')}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    aria-label={tr('checkout.dia_chi_nhan_hang_2')}
                  />
                </div>
                {addresses.length === 0 && (
                  <Link to="/addresses" className="mt-2 inline-block text-xs text-ink hover:underline">
                    {tr('checkout.them_dia_chi_moi_vao_so')}
                  </Link>
                )}
                {shippingError && (
                  <p className="mt-2 text-xs font-medium text-error" role="alert">
                    {shippingError}
                  </p>
                )}
              </div>
            )}

            {authenticated && items.length > 0 && (
              <div className="mt-3.5 border-t border-line pt-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <BadgePercent size={13} aria-hidden />
                  {tr('checkout.ma_giam_gia')}
                </p>
                <form
                  className="mt-2 flex items-stretch gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addCode(voucherInput);
                    setVoucherInput('');
                  }}
                >
                  <input
                    className="input tnum text-xs"
                    placeholder={tr('checkout.nhap_ma_vd_luavip10')}
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    maxLength={20}
                    aria-label={tr('checkout.ma_giam_gia')}
                  />
                  <button type="submit" className="btn btn--ghost btn--sm shrink-0" disabled={!voucherInput.trim()}>
                    <span className="btn-label">{tr('checkout.ap_dung')}</span>
                  </button>
                </form>

                {/* Gợi ý voucher có sẵn từ các shop trong giỏ */}
                {quote?.offers && quote.offers.length > 0 && (
                  <div className="mt-2.5">
                    <span className="text-[11px] text-ink-soft block mb-1.5 font-medium">{tr('checkout.ma_co_san_tu_cac_shop')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {quote.offers.map((o) => {
                        const using = voucherCodes.includes(o.code);
                        return (
                          <button
                            key={o.promotionId}
                            type="button"
                            onClick={() => (using ? removeCode(o.code) : addCode(o.code))}
                            className={clsx(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border transition-all',
                              using
                                ? 'bg-accent text-white border-accent shadow-xs'
                                : 'bg-paper text-ink border-line hover:border-accent hover:text-accent'
                            )}
                            title={offerText(o)}
                          >
                            <BadgePercent size={11} />
                            <span>{o.code}</span>
                            {using && <X size={10} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {orphanErrors.map((e) => (
                  <p key={e.code} className="mt-1.5 flex items-center gap-1.5 text-xs text-error">
                    <span className="tnum font-bold">{e.code}</span> {e.reason}
                    <button type="button" className="hover:opacity-70" aria-label={tr('checkout.bo_ma', { code: e.code })} onClick={() => removeCode(e.code)}>
                      <X size={12} aria-hidden />
                    </button>
                  </p>
                ))}
                <p className="mt-1.5 text-[11px] text-ink-soft">
                  {tr('checkout.moi_shop_dung_duoc_1_voucher')}
                </p>
              </div>
            )}

            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-ink-soft">{tr('checkout.san_pham_da_chon')}</dt>
                <dd className="tnum text-sm font-semibold text-ink">
                  {selectedCount} ({selectedItems.length} {tr('checkout.loai')}
                </dd>
              </div>
              {quote ? (
                <>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-sm text-ink-soft">{tr('checkout.tien_hang')}</dt>
                    <dd className="tnum text-sm text-ink">{formatVND(quote.totals.itemsSubtotal)}</dd>
                  </div>
                  {quote.totals.productDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">{tr('checkout.giam_gia_flash_sale')}</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(quote.totals.productDiscount)}</dd>
                    </div>
                  )}
                  {quote.totals.comboDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">Combo</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(quote.totals.comboDiscount)}</dd>
                    </div>
                  )}
                  {quote.totals.voucherDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">Voucher shop</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(quote.totals.voucherDiscount)}</dd>
                    </div>
                  )}
                  {(quote.totals.shippingFee > 0 || quote.shipping?.missingProvince) && (
                    <div className="border-t border-dashed border-line pt-2 mt-2">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="flex items-center gap-1 text-sm font-semibold text-ink">
                          <Truck size={14} className="text-accent" aria-hidden /> {tr('checkout.phi_van_chuyen')}{quote.shipping?.shops?.length || 0} {tr('checkout.kien')}
                        </dt>
                        <dd className="tnum text-sm font-bold text-ink">
                          {quote.shipping?.missingProvince ? (
                            <span className="text-xs font-normal text-error">{tr('checkout.chon_tinh_thanh_de_tinh')}</span>
                          ) : (
                            formatVND(quote.totals.shippingFee)
                          )}
                        </dd>
                      </div>

                      {/* Phân rã phí ship từng shop */}
                      {quote.shipping?.shops && quote.shipping.shops.length > 0 && !quote.shipping.missingProvince && (
                        <div className="mt-1.5 space-y-1 rounded bg-paper-emit/80 p-2 text-[11px]">
                          {quote.shipping.shops.map((sq) => {
                            const group = groups.find((g) => g.shopId === sq.shopId);
                            const fromArea = areas.find((a) => a.code === sq.fromProvinceCode);
                            const shopQuote = quote.shops.find((s) => s.shopId === sq.shopId);
                            const shipDiscount = shopQuote?.shippingDiscount ?? 0;
                            const zoneLabel =
                              sq.zone === 'SAME_PROVINCE'
                                ? tr('checkout.cung_tinh')
                                : sq.zone === 'SAME_REGION'
                                ? tr('checkout.cung_mien')
                                : sq.zone === 'NEAR_REGION'
                                ? tr('checkout.can_mien')
                                : tr('checkout.xuyen_mien');

                            return (
                              <div key={sq.shopId} className="flex items-center justify-between text-ink-soft">
                                <span className="truncate pr-1.5">
                                  • <strong className="text-ink font-medium">{group?.shopName || `Shop #${sq.shopId}`}</strong>:
                                  <span className="text-[10px] text-ink-soft ml-1">({fromArea?.name || sq.fromProvinceCode} · {zoneLabel})</span>
                                </span>
                                <span className="tnum shrink-0 font-semibold text-ink">
                                  {formatVND(sq.fee)}
                                  {shipDiscount > 0 && (
                                    <span className="ml-1 text-success font-bold">(-{formatVND(shipDiscount)})</span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {quote.totals.shippingDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">{tr('checkout.giam_phi_van_chuyen')}</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(quote.totals.shippingDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                    <dt className="text-sm text-ink-soft">{tr('checkout.tong_thanh_toan')}</dt>
                    <dd className={clsx('tnum text-2xl font-extrabold text-accent', quoteQuery.isFetching && 'opacity-60')}>
                      {formatVND(quote.totals.total)}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  {authenticated && selectedItems.length > 0 && quoteQuery.isError && (
                    <div className="rounded-lg bg-error/10 px-3 py-2 text-xs text-error" role="alert">
                      {tr('checkout.chua_tinh_duoc_gia_va_phi_2')}{' '}
                      <button type="button" className="font-semibold underline" onClick={() => quoteQuery.refetch()}>
                        {tr('checkout.tinh_lai')}
                      </button>
                    </div>
                  )}
                  {selectedDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">{tr('checkout.giam_gia')}</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(selectedDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                    <dt className="text-sm text-ink-soft">{tr('checkout.tong_tien')}</dt>
                    <dd className="tnum text-2xl font-extrabold text-accent">{formatVND(selectedTotal)}</dd>
                  </div>
                </>
              )}
            </dl>
            {authenticated && (
              <fieldset className="mt-4 border-t border-line pt-4">
                <legend className="text-sm font-semibold text-ink">{tr('checkout.phuong_thuc_thanh_toan')}</legend>
                <label className={clsx('mt-2.5 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'COD' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="COD" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">{tr('checkout.thanh_toan_khi_nhan_hang_cod')}</span><span className="mt-0.5 block text-xs text-ink-soft">{tr('checkout.thanh_toan_tien_mat_khi_nhan')}</span></span>
                </label>
                <label className={clsx('mt-2 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'VNPAY' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="VNPAY" checked={paymentMethod === 'VNPAY'} onChange={() => setPaymentMethod('VNPAY')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">VNPAY</span><span className="mt-0.5 block text-xs text-ink-soft">{tr('checkout.chon_quet_qr_hoac_phuong_thuc')}</span></span>
                </label>
                <label className={clsx('mt-2 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'VIETQR' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="VIETQR" checked={paymentMethod === 'VIETQR'} onChange={() => setPaymentMethod('VIETQR')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">{tr('checkout.chuyen_khoan_ngan_hang_vietqr')}</span><span className="mt-0.5 block text-xs text-ink-soft">{tr('checkout.quet_ma_bang_app_ngan_hang')}</span></span>
                </label>
              </fieldset>
            )}
            <Button
              wide
              className="mt-5"
              loading={orderMutation.isPending || vnpayMutation.isPending}
              onClick={checkout}
              disabled={selectedItems.length === 0}
            >
              {authenticated ? (paymentMethod === 'VNPAY' ? tr('checkout.tiep_tuc_thanh_toan_vnpay') : paymentMethod === 'VIETQR' ? tr('checkout.lay_ma_qr_chuyen_khoan') : tr('checkout.dat_hang_cod')) : tr('checkout.dang_nhap_de_dat_hang')}
            </Button>
            {!authenticated && (
              <p className="mt-3 text-center text-xs leading-relaxed text-ink-soft">
                {tr('checkout.sau_khi_dang_nhap_gio_hang')}
              </p>
            )}
            {items.some((item) => item.quantity >= item.sku.stock) && (
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                {tr('checkout.mot_so_san_pham_dang_cham')}
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
