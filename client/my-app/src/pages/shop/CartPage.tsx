import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, BadgePercent, Lock, MapPin, Minus, Plus, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import axios from 'axios';
import { errorMessage, useAuth } from '../../auth/AuthContext';
import { buyerOrderControllerCreate, useAddressControllerFindAll } from '../../api/hooks';
import { useCart, type CartItemView } from '../../lib/useCart';
import { Button } from '../../components/ui/Button';
import { ProductImage } from '../../components/ProductImage';
import { formatVND, pickName } from '../../lib/format';

/** Giá sau khuyến mãi của một item (làm tròn 2 chữ số thập phân). */
function unitPrice(item: CartItemView): number {
  const percent = item.promotionPercent ?? 0;
  if (percent <= 0) return item.sku.price;
  return Math.round(item.sku.price * (1 - percent / 100) * 100) / 100;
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
  const [shippingAddress, setShippingAddress] = useState(
    () => localStorage.getItem('lastShippingAddress') || ''
  );
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'VNPAY'>('COD');

  const { data: addressesRes } = useAddressControllerFindAll({
    query: { enabled: authenticated },
  });
  const addresses = addressesRes?.data ?? [];

  useEffect(() => {
    if (user) {
      if (!shippingName) setShippingName(user.name || '');
      if (!shippingPhone) setShippingPhone(user.phoneNumber || '');
      
      // Tự động điền địa chỉ mặc định nếu chưa có địa chỉ lưu trong localStorage
      if (!shippingAddress && addresses.length > 0) {
        const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
        setShippingName(defaultAddr.fullName);
        setShippingPhone(defaultAddr.phone);
        setShippingAddress(`${defaultAddr.detail}, ${defaultAddr.ward}, ${defaultAddr.district}, ${defaultAddr.province}`);
      }
    }
  }, [user, addresses, shippingAddress, shippingName, shippingPhone]);

  useEffect(() => {
    if (shippingAddress) {
      localStorage.setItem('lastShippingAddress', shippingAddress);
    }
  }, [shippingAddress]);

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
        voucherCode: voucherCode.trim() || undefined,
        shippingName: shippingName.trim() || undefined,
        shippingPhone: shippingPhone.trim() || undefined,
        shippingAddress: shippingAddress.trim() || undefined,
      }),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries({ queryKey: ['/cart'] });
      queryClient.invalidateQueries({ queryKey: ['/buyer/orders'] });
      toast.success('Đã tạo đơn hàng');
      navigate(`/orders/${data.id}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const vnpayMutation = useMutation({
    mutationFn: (cartItemIds: number[]) => axios.post<{ id: number }>('/buyer/payments/vnpay', {
      cartItemIds,
      voucherCode: voucherCode.trim() || undefined,
      shippingName: shippingName.trim(),
      shippingPhone: shippingPhone.trim(),
      shippingAddress: shippingAddress.trim(),
    }),
    onSuccess: ({ data }) => {
      navigate(`/payments/${data.id}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const step = (item: CartItemView, delta: number) => {
    const next = Math.min(Math.max(item.quantity + delta, 1), item.sku.stock);
    if (next !== item.quantity) {
      updateItem(item.id, next);
    }
  };

  const checkout = () => {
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
    if (shippingPhone.trim().length < 8) {
      setShippingError('Số điện thoại phải có ít nhất 8 chữ số');
      return;
    }
    if (shippingAddress.trim().length < 5) {
      setShippingError('Địa chỉ giao hàng quá ngắn (tối thiểu 5 ký tự)');
      return;
    }
    const code = voucherCode.trim();
    if (code && !/^[A-Z0-9]{4,20}$/i.test(code)) {
      setShippingError('Mã giảm giá không hợp lệ (4-20 ký tự chữ và số)');
      return;
    }
    setShippingError(null);
    const cartItemIds = selectedItems.map((item) => item.id);
    if (paymentMethod === 'VNPAY') {
      vnpayMutation.mutate(cartItemIds);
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
        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-4">
            {groups.map((group) => {
              const groupIds = group.items.map((i) => i.id);
              const groupAll = groupIds.every((id) => selected.has(id));
              return (
                <section
                  key={group.shopId}
                  className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]"
                >
                  <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-accent"
                      checked={groupAll}
                      onChange={() => toggleGroup(group.items)}
                      aria-label={`Chọn toàn bộ ${group.shopName || 'cửa hàng'}`}
                    />
                    <h2 className="text-sm font-bold text-ink">
                      {group.shopName || 'Sàn'}
                    </h2>
                    <span className="text-xs text-ink-soft">
                      {group.items.length} mục
                    </span>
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
                    const finalPrice = unitPrice(item);
                    const lineTotal = item.quantity * finalPrice;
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
                            alt={productName ?? item.sku.value}
                            className="h-16 w-16 flex-shrink-0 rounded-md border border-line"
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
                          </div>
                        </div>

                        <p className="tnum text-left text-sm md:text-right">
                          {item.promotionPercent ? (
                            <span className="inline-flex flex-col items-start gap-0.5 md:items-end">
                              <span className="flex items-center gap-1">
                                <s className="text-ink-soft">{formatVND(item.sku.price)}</s>
                                <span className="rounded-sm bg-error/10 px-1 py-px text-[10px] font-bold text-error">
                                  -{item.promotionPercent}%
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

          <aside className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)] lg:sticky lg:top-32">
            <h2 className="text-sm font-bold text-ink">Tóm tắt đơn hàng</h2>

            {/* thông tin giao hàng */}
            {authenticated && items.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <MapPin size={13} aria-hidden />
                  Thông tin giao hàng
                </p>
                {addresses.length > 0 && (
                  <div className="mt-2.5 mb-3">
                    <select
                      className="input w-full cursor-pointer text-sm font-medium text-ink bg-paper-emit border-line"
                      onChange={(e) => {
                        const addr = addresses.find(a => a.id.toString() === e.target.value);
                        if (addr) {
                          setShippingName(addr.fullName);
                          setShippingPhone(addr.phone);
                          setShippingAddress(`${addr.detail}, ${addr.ward}, ${addr.district}, ${addr.province}`);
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
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <input
                    className="input"
                    placeholder="Tên người nhận *"
                    value={shippingName}
                    onChange={(e) => setShippingName(e.target.value)}
                    aria-label="Tên người nhận"
                  />
                  <input
                    className="input"
                    placeholder="Số điện thoại *"
                    type="tel"
                    value={shippingPhone}
                    onChange={(e) => setShippingPhone(e.target.value)}
                    aria-label="Số điện thoại người nhận"
                  />
                  <textarea
                    className="input min-h-16 w-full resize-y"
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
              <div className="mt-4 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <BadgePercent size={13} aria-hidden />
                  Mã giảm giá
                </p>
                <div className="mt-2.5 flex items-stretch gap-2">
                  <input
                    className="input tnum"
                    placeholder="Nhập mã (vd: SALE20)"
                    value={voucherCode}
                    onChange={(e) =>
                      setVoucherCode(e.target.value.toUpperCase())
                    }
                    maxLength={20}
                    aria-label="Mã giảm giá"
                  />
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">
                  Mã sẽ được kiểm tra khi đặt hàng. Mã sai hoặc hết lượt sẽ báo
                  lỗi.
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
              {selectedDiscount > 0 && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-sm text-ink-soft">Giảm giá</dt>
                  <dd className="tnum text-sm font-semibold text-error">
                    -{formatVND(selectedDiscount)}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                <dt className="text-sm text-ink-soft">Tổng tiền</dt>
                <dd className="tnum text-2xl font-extrabold text-accent">
                  {formatVND(selectedTotal)}
                </dd>
              </div>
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
              </fieldset>
            )}
            <Button
              wide
              className="mt-5"
              loading={orderMutation.isPending || vnpayMutation.isPending}
              onClick={checkout}
              disabled={selectedItems.length === 0}
            >
              {authenticated ? (paymentMethod === 'VNPAY' ? 'Tiếp tục thanh toán VNPAY' : 'Đặt hàng COD') : 'Đăng nhập để đặt hàng'}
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
