import { useEffect, useMemo, useRef, useState } from 'react';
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
  Sparkles,
  Zap,
  Flame,
  Lightbulb,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Store,
  MessageCircle,
  X,
  Truck,
} from 'lucide-react';
import clsx from 'clsx';
import axios from 'axios';
import { errorMessage, useAuth } from '../../auth/AuthContext';
import {
  areaControllerList,
  buyerOrderControllerCreate,
  cartControllerAddItem,
  cartControllerQuote,
  type CartControllerQuote200,
  type CartControllerQuote200OffersItem,
  getCartControllerGetCartQueryKey,
  productControllerFindById,
  useAddressControllerFindAll,
} from '../../api/hooks';
import { useCart, type CartItemView } from '../../lib/useCart';
import { Button } from '../../components/ui/Button';
import { ProductImage, getProductFallbackImage } from '../../components/ProductImage';
import { formatVND, pickName } from '../../lib/format';
import { optimizeCart, type OptimizeCartResult, type AiEngine } from '../../api/ai';

/** Trích xuất ảnh đầu tiên của SKU trong giỏ hàng, fallback thông minh theo tên sản phẩm. */
function getCartItemImage(item: CartItemView): string | undefined {
  const raw = item.sku.images ?? (item as unknown as { image?: string }).image;
  if (Array.isArray(raw) && raw.length > 0) {
    const first = raw[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
  }
  if (typeof raw === 'string') {
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
          return parsed[0];
        }
      } catch {
        // ignore
      }
    }
    if (raw.trim()) return raw.trim();
  }
  const productName = pickName(item.sku.product.translations);
  return getProductFallbackImage(productName ?? item.sku.value);
}

/** Giá sau khuyến mãi của một item khi chưa có báo giá server (giỏ hàng tạm của khách chưa đăng nhập). */
function unitPrice(item: CartItemView): number {
  const percent = item.promotionPercent ?? 0;
  if (percent <= 0) return item.sku.price;
  return Math.round(item.sku.price * (1 - percent / 100));
}

type Quote = CartControllerQuote200;
type Offer = CartControllerQuote200OffersItem;

function offerText(o: Offer): string {
  const min = o.minOrderValue > 0 ? ` · đơn từ ${formatVND(o.minOrderValue)}` : '';
  if (o.kind === 'AMOUNT') return `Giảm ${formatVND(o.amount ?? 0)}${min}`;
  if (o.kind === 'FREESHIP') return `Freeship${o.maxDiscount ? ` tối đa ${formatVND(o.maxDiscount)}` : ''}${min}`;
  return `Giảm ${o.percent}%${o.maxDiscount ? ` tối đa ${formatVND(o.maxDiscount)}` : ''}${min}`;
}

/** Voucher của một shop trong giỏ: chọn từ danh sách hoặc bỏ mã đang áp. */
function ShopVouchers({
  shopId,
  quote,
  codes,
  onAdd,
  onRemove,
}: {
  shopId: number;
  quote: Quote | undefined;
  codes: string[];
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
}) {
  const [open, setOpen] = useState(true);
  if (!quote) return null;
  const shop = quote.shops.find((s) => s.shopId === shopId);
  const offers = quote.offers.filter((o) => o.shopId === shopId);
  const applied = [shop?.voucher, shop?.freeship].filter((v): v is NonNullable<typeof v> => !!v);
  const errors = quote.voucherErrors.filter((e) => offers.some((o) => o.code === e.code));
  if (!shop || (offers.length === 0 && applied.length === 0 && shop.combos.length === 0)) return null;
  return (
    <div className="border-t border-line bg-paper-emit/40 px-4 py-3 text-xs">
      {shop.combos.map((c) => (
        <p key={c.promotionId} className="flex items-center gap-1.5 font-semibold text-success">
          <Flame size={13} aria-hidden /> {c.name}: -{formatVND(c.discount)}
        </p>
      ))}
      {applied.map((v) => (
        <p key={v.promotionId} className="mt-1 flex items-center gap-1.5">
          <BadgePercent size={13} className="text-accent" aria-hidden />
          <span className="tnum font-bold text-accent">{v.code}</span>
          <span className="text-ink-soft">{v.discount > 0 ? `-${formatVND(v.discount)}` : 'đã áp dụng'}</span>
          <button type="button" className="ml-1 text-ink-soft hover:text-error" aria-label={`Bỏ mã ${v.code}`} onClick={() => onRemove(v.code ?? '')}>
            <X size={12} aria-hidden />
          </button>
        </p>
      ))}
      {errors.map((e) => (
        <p key={e.code} className="mt-1 flex items-center gap-1.5 text-error">
          <span className="tnum font-bold">{e.code}</span> {e.reason}
          <button type="button" className="ml-1 hover:opacity-70" aria-label={`Bỏ mã ${e.code}`} onClick={() => onRemove(e.code)}>
            <X size={12} aria-hidden />
          </button>
        </p>
      ))}
      {offers.length > 0 && (
        <button type="button" className="mt-1.5 inline-flex items-center gap-1 font-semibold text-accent hover:underline" onClick={() => setOpen((v) => !v)}>
          <BadgePercent size={13} aria-hidden /> Voucher của shop ({offers.length}) {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      )}
      {open && (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {offers.map((o) => {
            const using = codes.includes(o.code);
            return (
              <li key={o.promotionId} className={clsx('flex items-center justify-between gap-2 rounded-md border bg-white px-2.5 py-2', using ? 'border-accent' : 'border-line')}>
                <span className="min-w-0">
                  <span className="tnum block font-bold text-ink">{o.code} <span className="font-normal text-ink-soft">· {o.name}</span></span>
                  <span className="block text-ink-soft">{offerText(o)}</span>
                  {!o.eligible && o.reason && <span className="block text-error">{o.reason}</span>}
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost shrink-0"
                  disabled={!o.eligible && !using}
                  onClick={() => (using ? onRemove(o.code) : onAdd(o.code))}
                >
                  <span className="btn-label">{using ? 'Bỏ' : 'Dùng'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CartAiOptimizer({
  selectedIds,
  onApplyVoucher,
}: {
  selectedIds: number[];
  onApplyVoucher: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OptimizeCartResult | null>(null);

  const handleOptimize = async () => {
    if (selectedIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm để AI thẩm định');
      return;
    }
    setLoading(true);
    try {
      const res = await optimizeCart({
        cartItemIds: selectedIds,
        engine: 'ckey',
        persona: 'smart_saver',
      });
      setResult(res.data);
      setOpen(true);
      toast.success('Đã thẩm định giỏ hàng thành công!');
    } catch {
      toast.error('AI đang bận, vui lòng thử lại sau giây lát!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-5 overflow-hidden rounded-xl border border-line bg-paper-emit p-4 shadow-xs transition-all">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold/30 bg-ink text-gold shadow-xs">
            <Sparkles size={16} />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              AI Thẩm định & Tối ưu giỏ hàng
            </h3>
            <p className="text-[11px] text-ink-soft">Săn deal hời, gom đơn freeship và áp mã giảm giá tối ưu</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOptimize}
            disabled={loading || selectedIds.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong active:scale-[0.99] disabled:opacity-50"
          >
            <Sparkles size={13} />
            {loading ? 'Đang thẩm định...' : 'Thẩm định ngay'}
          </button>
          {result && (
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex items-center gap-1 text-xs font-semibold text-ink-soft hover:text-ink transition-colors"
            >
              {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}
        </div>
      </div>

      {/* Result Section */}
      {result && open && (
        <div className="mt-3.5 space-y-3 border-t border-line pt-3 text-xs animate-in fade-in duration-200">
          {/* Deal Score Badge */}
          <div className="flex items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs">
            <div>
              <span className="text-[11px] font-semibold text-ink-soft">Điểm tối ưu (Deal Score)</span>
              <p className="text-xs font-bold text-ink">
                {result.dealScore >= 80 ? '🌟 Cực hời, chốt ngay!' : result.dealScore >= 60 ? '👍 Khá ổn, có thể tối ưu thêm' : '⚠️ Chưa tối ưu, xem mẹo bên dưới!'}
              </p>
            </div>
            <div
              className={clsx(
                'flex h-12 w-12 items-center justify-center rounded-full font-black text-sm text-white shadow-inner',
                result.dealScore >= 80 ? 'bg-emerald-600' : result.dealScore >= 60 ? 'bg-gold' : 'bg-accent',
              )}
            >
              {result.dealScore}
            </div>
          </div>

          {/* AI Summary */}
          <div className="rounded-xl border border-line bg-white p-3 leading-relaxed text-ink">
            {result.summary}
          </div>

          {/* Savings Tips */}
          {result.savingsTips && result.savingsTips.length > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[11px] font-bold text-ink">
                <Lightbulb size={13} className="text-gold" /> Mẹo tiết kiệm chi phí:
              </p>
              <ul className="space-y-1 pl-1">
                {result.savingsTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-[11px] text-ink">
                    <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommended Vouchers */}
          {result.recommendedVouchers && result.recommendedVouchers.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="flex items-center gap-1 text-[11px] font-bold text-ink">
                <BadgePercent size={13} className="text-accent" /> Voucher AI gợi ý áp dụng:
              </p>
              <div className="space-y-1">
                {result.recommendedVouchers.map((v) => (
                  <div
                    key={v.code}
                    className="flex items-center justify-between rounded-lg border border-dashed border-line-strong bg-white px-2.5 py-1.5"
                  >
                    <div>
                      <span className="font-mono font-bold text-ink">{v.code}</span>
                      <span className="mx-1 text-ink-soft/40">•</span>
                      <span className="text-[11px] font-semibold text-emerald-600">{v.discount}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyVoucher(v.code);
                        toast.success(`Đã áp dụng mã: ${v.code}`);
                      }}
                      className="rounded bg-accent px-2 py-0.5 text-[10px] font-bold text-white transition-all hover:bg-accent-strong active:scale-95"
                    >
                      Dùng mã này
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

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
                toast.success('Đã thêm sản phẩm thỏa thuận vào giỏ hàng!');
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
  const addresses = addressesRes?.data ?? [];

  // Seller không được phép vào giỏ hàng và đặt mua hàng trên sàn
  if (user?.roleId === 2) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 shadow-sm">
          <span className="text-4xl">🏪</span>
          <h2 className="mt-4 text-lg font-bold text-amber-950">Tài khoản Người bán (Seller)</h2>
          <p className="mt-2 text-sm text-amber-800 leading-relaxed">
            Theo quy định nghiệp vụ, tài khoản Người bán không thể thực hiện đặt mua hàng trên sàn.
            Vui lòng sử dụng tài khoản Người mua (Buyer) nếu bạn muốn mua sắm.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/seller"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-strong transition-colors"
            >
              Về Kênh người bán
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Tự động nhận diện mã tỉnh/thành nếu dữ liệu địa chỉ cũ chưa có provinceCode
  const resolveProvinceCode = (addr: { provinceCode?: string | null; province?: string | null; detail?: string | null; address?: string | null }) => {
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
  };

  // Điền sẵn thông tin nhận hàng một lần cho mỗi tài khoản: địa chỉ người này dùng lần trước,
  // nếu chưa có thì địa chỉ mặc định trong sổ địa chỉ. Không bao giờ lấy dữ liệu của tài khoản khác.
  useEffect(() => {
    if (!user || prefilledFor.current === user.id || !addressesRes) return;
    prefilledFor.current = user.id;
    try {
      localStorage.removeItem('lastShippingAddress');
      localStorage.removeItem('lastShippingProvince');
    } catch {
      /* bỏ qua */
    }
    let saved: { name?: string; phone?: string; address?: string; provinceCode?: string } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(`lastShipping:${user.id}`) || 'null');
    } catch {
      saved = null;
    }
    const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
    if (saved?.address) {
      setShippingName(saved.name || user.name || '');
      setShippingPhone(saved.phone || user.phoneNumber || '');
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
      setShippingPhone(user.phoneNumber || '');
    }
  }, [user, addresses, addressesRes, areas]);

  // Nếu đã có địa chỉ giao hàng mà mã tỉnh chưa có, tự động dò tìm theo danh sách tỉnh/thành
  useEffect(() => {
    if (!shippingProvinceCode && shippingAddress && areas.length > 0) {
      const code = resolveProvinceCode({ address: shippingAddress });
      if (code) {
        setShippingProvinceCode(code);
        setShippingError(null);
      }
    }
  }, [shippingAddress, shippingProvinceCode, areas]);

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
    enabled: authenticated && selectedItems.length > 0,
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
      toast.success(ids.length > 1 ? `Đã tạo ${ids.length} đơn hàng theo từng cửa hàng` : 'Đã tạo đơn hàng');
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
      setShippingError('Vui lòng chọn ít nhất một sản phẩm để đặt hàng');
      return;
    }
    if (!shippingName.trim() || !shippingPhone.trim() || !shippingAddress.trim()) {
      setShippingError('Vui lòng điền đầy đủ tên người nhận, số điện thoại và địa chỉ');
      return;
    }
    if (!shippingProvinceCode) {
      setShippingError('Vui lòng chọn tỉnh/thành nhận hàng để tính phí vận chuyển');
      return;
    }
    if (shippingPhone.trim().length < 8) {
      setShippingError('Số điện thoại phải có ít nhất 8 chữ số');
      return;
    }
    if (shippingAddress.trim().length < 5) {
      setShippingError('Địa chỉ giao hàng quá ngắn (tối thiểu 5 ký tự)');
      return;
    }
    if (quote && quote.voucherErrors.length > 0) {
      setShippingError(`Mã ${quote.voucherErrors[0].code}: ${quote.voucherErrors[0].reason} Bỏ mã này hoặc chọn mã khác để đặt hàng.`);
      return;
    }
    if (authenticated && quoteQuery.isFetching) {
      setShippingError('Đang tính lại giá, vui lòng thử lại sau giây lát.');
      return;
    }
    // Không có báo giá thì người mua chưa thấy phí ship: không cho đặt (tránh gửi đơn không kèm tổng kiểm tra).
    if (authenticated && !quote) {
      setShippingError('Chưa tính được giá và phí vận chuyển. Bấm "Tính lại" rồi đặt hàng.');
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

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">Giỏ hàng</h1>
        <span className="text-sm text-ink-soft">
          {items.length > 0 ? `${items.length} mục` : ''}
        </span>
        <Link
          to="/products"
          className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-opacity hover:opacity-80"
        >
          <ArrowLeft size={15} aria-hidden />
          Tiếp tục mua sắm
        </Link>
      </div>

      {!authenticated && items.length > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-gold-soft px-4 py-2.5 text-xs font-medium text-ink">
          <Lock size={13} aria-hidden />
          Bạn đang xem giỏ hàng tạm. Đăng nhập để đặt hàng — sản phẩm trong giỏ
          sẽ được gộp vào tài khoản của bạn.
        </p>
      )}

      {isPending ? (
        <p className="mt-6 text-sm text-ink-soft">Đang tải giỏ hàng…</p>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-24 text-center shadow-[var(--shadow-card)]">
          <p className="text-base font-bold text-ink">Giỏ hàng đang trống</p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            Chưa có sản phẩm nào trong giỏ. Sản phẩm thêm vào sẽ nằm ở đây,
            sẵn sàng để đặt hàng.
          </p>
          <Link
            to="/products"
            className="mt-1 rounded-md bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
          >
            Mua sắm ngay
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col gap-4">
            {/* AI Cart Optimizer */}
            {authenticated && items.length > 0 && (
              <CartAiOptimizer
                selectedIds={Array.from(selected)}
                onApplyVoucher={(code) => addCode(code)}
              />
            )}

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
                        aria-label={`Chọn toàn bộ ${group.shopName || 'cửa hàng'}`}
                      />
                      <div className="flex items-center gap-1.5">
                        <Store size={15} className="text-accent shrink-0" />
                        {group.shopId > 0 ? (
                          <Link
                            to={`/shop/${group.shopId}`}
                            className="text-sm font-bold text-ink hover:text-accent hover:underline transition-colors"
                          >
                            {group.shopName || 'Gian Hàng'}
                          </Link>
                        ) : (
                          <h2 className="text-sm font-bold text-ink">
                            {group.shopName || 'Gian Hàng'}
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
                              Kho: {fromArea?.name || sq?.fromProvinceCode}
                              {sq?.fee ? ` · Ship: ${formatVND(sq.fee)}` : ''}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-ink-soft hidden sm:inline">
                        {group.items.length} mục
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
                    <span>Sản phẩm</span>
                    <span className="text-right">Đơn giá</span>
                    <span className="text-center">Số lượng</span>
                    <span className="text-right">Thành tiền</span>
                    <span aria-hidden />
                  </div>

                  {group.items.map((item, idx) => {
                    const productName = pickName(item.sku.product.translations);
                    const brandName = pickName(item.sku.product.brand.translations);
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
                          aria-label={`Chọn ${productName ?? item.sku.value}`}
                        />
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={getCartItemImage(item)}
                            alt={productName ?? item.sku.value}
                            className="h-16 w-16 flex-shrink-0 rounded-md border border-line object-cover"
                            iconSize="1.25rem"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/products/${item.sku.product.id}`}
                              className="line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors hover:text-accent"
                            >
                              {productName ?? item.sku.product.sku}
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
                                  ? `Chỉ còn ${ql.flashNotice.available} suất giá sale ${formatVND(ql.flashNotice.salePrice)}. Giảm số lượng xuống ${ql.flashNotice.available} để được giá sale.`
                                  : `Đã hết suất giá sale ${formatVND(ql.flashNotice.salePrice)}, đang tính giá thường.`}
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
                              aria-label="Giảm số lượng"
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
                              aria-label="Tăng số lượng"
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
                            aria-label="Xóa khỏi giỏ"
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
              Chọn tất cả ({items.length})
            </label>
          </div>

          <aside className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)] lg:sticky lg:top-24">
            <h2 className="text-sm font-bold text-ink">Tóm tắt đơn hàng</h2>

            {/* thông tin giao hàng */}
            {authenticated && items.length > 0 && (
              <div className="mt-3.5 border-t border-line pt-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <MapPin size={13} aria-hidden />
                  Thông tin giao hàng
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
                      <option value="" disabled>-- Chọn địa chỉ đã lưu --</option>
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
                    placeholder="Tên người nhận *"
                    value={shippingName}
                    onChange={(e) => setShippingName(e.target.value)}
                    aria-label="Tên người nhận"
                  />
                  <input
                    className="input text-xs"
                    placeholder="Số điện thoại *"
                    type="tel"
                    value={shippingPhone}
                    onChange={(e) => setShippingPhone(e.target.value)}
                    aria-label="Số điện thoại người nhận"
                  />
                  <select
                    className="input w-full cursor-pointer text-xs"
                    value={shippingProvinceCode}
                    onChange={(e) => {
                      setShippingProvinceCode(e.target.value);
                      setShippingError(null);
                    }}
                    aria-label="Tỉnh/thành nhận hàng"
                  >
                    <option value="">-- Tỉnh/thành nhận hàng * --</option>
                    {areas.map((a) => (
                      <option key={a.code} value={a.code}>{a.name}</option>
                    ))}
                  </select>
                  <textarea
                    className="input min-h-14 w-full resize-y text-xs"
                    placeholder="Địa chỉ nhận hàng *"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    aria-label="Địa chỉ nhận hàng"
                  />
                </div>
                {addresses.length === 0 && (
                  <Link to="/addresses" className="mt-2 inline-block text-xs text-blue-600 hover:underline">
                    + Thêm địa chỉ mới vào sổ địa chỉ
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
                  Mã giảm giá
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
                    placeholder="Nhập mã (vd: LUAVIP10)"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    maxLength={20}
                    aria-label="Mã giảm giá"
                  />
                  <button type="submit" className="btn btn--ghost btn--sm shrink-0" disabled={!voucherInput.trim()}>
                    <span className="btn-label">Áp dụng</span>
                  </button>
                </form>

                {/* Gợi ý voucher có sẵn từ các shop trong giỏ */}
                {quote?.offers && quote.offers.length > 0 && (
                  <div className="mt-2.5">
                    <span className="text-[11px] text-ink-soft block mb-1.5 font-medium">Mã có sẵn từ các shop:</span>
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
                    <button type="button" className="hover:opacity-70" aria-label={`Bỏ mã ${e.code}`} onClick={() => removeCode(e.code)}>
                      <X size={12} aria-hidden />
                    </button>
                  </p>
                ))}
                <p className="mt-1.5 text-[11px] text-ink-soft">
                  Mỗi shop dùng được 1 voucher giảm giá và 1 voucher freeship.
                </p>
              </div>
            )}

            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-ink-soft">Sản phẩm đã chọn</dt>
                <dd className="tnum text-sm font-semibold text-ink">
                  {selectedCount} ({selectedItems.length} loại)
                </dd>
              </div>
              {quote ? (
                <>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-sm text-ink-soft">Tiền hàng</dt>
                    <dd className="tnum text-sm text-ink">{formatVND(quote.totals.itemsSubtotal)}</dd>
                  </div>
                  {quote.totals.productDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">Giảm giá / flash sale</dt>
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
                          <Truck size={14} className="text-accent" aria-hidden /> Phí vận chuyển ({quote.shipping?.shops?.length || 0} kiện)
                        </dt>
                        <dd className="tnum text-sm font-bold text-ink">
                          {quote.shipping?.missingProvince ? (
                            <span className="text-xs font-normal text-error">Chọn tỉnh/thành để tính</span>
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
                                ? 'Cùng tỉnh'
                                : sq.zone === 'SAME_REGION'
                                ? 'Cùng miền'
                                : sq.zone === 'NEAR_REGION'
                                ? 'Cận miền'
                                : 'Xuyên miền';

                            return (
                              <div key={sq.shopId} className="flex items-center justify-between text-ink-soft">
                                <span className="truncate pr-1.5">
                                  • <strong className="text-ink font-medium">{group?.shopName || `Shop #${sq.shopId}`}</strong>:
                                  <span className="text-[10px] text-ink-soft ml-1">({fromArea?.name || sq.fromProvinceCode} · {zoneLabel})</span>
                                </span>
                                <span className="tnum shrink-0 font-semibold text-ink">
                                  {formatVND(sq.fee)}
                                  {shipDiscount > 0 && (
                                    <span className="ml-1 text-emerald-600 font-bold">(-{formatVND(shipDiscount)})</span>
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
                      <dt className="text-sm text-ink-soft">Giảm phí vận chuyển</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(quote.totals.shippingDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                    <dt className="text-sm text-ink-soft">Tổng thanh toán</dt>
                    <dd className={clsx('tnum text-2xl font-extrabold text-accent', quoteQuery.isFetching && 'opacity-60')}>
                      {formatVND(quote.totals.total)}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  {authenticated && selectedItems.length > 0 && quoteQuery.isError && (
                    <div className="rounded-lg bg-error/10 px-3 py-2 text-xs text-error" role="alert">
                      Chưa tính được giá và phí vận chuyển.{' '}
                      <button type="button" className="font-semibold underline" onClick={() => quoteQuery.refetch()}>
                        Tính lại
                      </button>
                    </div>
                  )}
                  {selectedDiscount > 0 && (
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-ink-soft">Giảm giá</dt>
                      <dd className="tnum text-sm font-semibold text-error">-{formatVND(selectedDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                    <dt className="text-sm text-ink-soft">Tổng tiền</dt>
                    <dd className="tnum text-2xl font-extrabold text-accent">{formatVND(selectedTotal)}</dd>
                  </div>
                </>
              )}
            </dl>
            {authenticated && (
              <fieldset className="mt-4 border-t border-line pt-4">
                <legend className="text-sm font-semibold text-ink">Phương thức thanh toán</legend>
                <label className={clsx('mt-2.5 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'COD' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="COD" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">Thanh toán khi nhận hàng (COD)</span><span className="mt-0.5 block text-xs text-ink-soft">Thanh toán tiền mặt khi nhận được hàng.</span></span>
                </label>
                <label className={clsx('mt-2 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'VNPAY' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="VNPAY" checked={paymentMethod === 'VNPAY'} onChange={() => setPaymentMethod('VNPAY')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">VNPAY</span><span className="mt-0.5 block text-xs text-ink-soft">Chọn quét QR hoặc phương thức được VNPAY hỗ trợ.</span></span>
                </label>
                <label className={clsx('mt-2 flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors', paymentMethod === 'VIETQR' ? 'border-accent bg-accent/5' : 'border-line hover:border-line-strong')}>
                  <input type="radio" name="payment-method" value="VIETQR" checked={paymentMethod === 'VIETQR'} onChange={() => setPaymentMethod('VIETQR')} className="mt-0.5 accent-accent" />
                  <span><span className="block text-sm font-semibold text-ink">Chuyển khoản ngân hàng (VietQR)</span><span className="mt-0.5 block text-xs text-ink-soft">Quét mã bằng app ngân hàng bất kỳ, đơn tự xác nhận khi tiền vào.</span></span>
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
              {authenticated ? (paymentMethod === 'VNPAY' ? 'Tiếp tục thanh toán VNPAY' : paymentMethod === 'VIETQR' ? 'Lấy mã QR chuyển khoản' : 'Đặt hàng COD') : 'Đăng nhập để đặt hàng'}
            </Button>
            {!authenticated && (
              <p className="mt-3 text-center text-xs leading-relaxed text-ink-soft">
                Sau khi đăng nhập, giỏ hàng tạm sẽ tự động gộp vào tài khoản.
              </p>
            )}
            {items.some((item) => item.quantity >= item.sku.stock) && (
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                Một số sản phẩm đang chạm giới hạn tồn kho.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
