import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '../auth/AuthContext';
import {
  cartControllerRemoveItem,
  cartControllerUpdateItem,
  orderControllerCreate,
  useCartControllerGetCart,
} from '../api/hooks';
import type { CartControllerGetCart200Item } from '../api/hooks';
import { Button } from '../components/ui/Button';
import { ProductImage } from '../components/ProductImage';
import { formatVND, firstImage, pickName } from '../lib/format';

const cartKey = ['/cart'];

export function CartPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const cartQuery = useCartControllerGetCart({
    query: { select: (res) => res.data },
  });

  const invalidateCart = () =>
    queryClient.invalidateQueries({ queryKey: cartKey });

  const updateMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: number; quantity: number }) =>
      cartControllerUpdateItem(id, { quantity }),
    onSuccess: invalidateCart,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => cartControllerRemoveItem(id),
    onSuccess: () => {
      invalidateCart();
      toast.success('Đã xóa khỏi giỏ hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const orderMutation = useMutation({
    mutationFn: (cartItemIds: number[]) =>
      orderControllerCreate({ cartItemIds }),
    onSuccess: ({ data }) => {
      invalidateCart();
      queryClient.invalidateQueries({ queryKey: ['/orders'] });
      toast.success('Đã tạo đơn hàng');
      navigate(`/orders/${data.id}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const groups = cartQuery.data ?? [];
  const items = groups.flatMap((group) => group.items);
  const total = items.reduce(
    (sum, item) => sum + item.quantity * item.sku.price,
    0,
  );

  const step = (
    item: CartControllerGetCart200Item['items'][number],
    delta: number,
  ) => {
    const next = Math.min(Math.max(item.quantity + delta, 1), item.sku.stock);
    if (next !== item.quantity) {
      updateMutation.mutate({ id: item.id, quantity: next });
    }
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

      {cartQuery.isPending ? (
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
            {groups.map((group) => (
              <section
                key={group.shopId}
                className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]"
              >
                <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
                  <h2 className="text-sm font-bold text-ink">
                    {group.shopName}
                  </h2>
                  <span className="text-xs text-ink-soft">
                    {group.items.length} mục
                  </span>
                </header>

                {/* ledger header */}
                <div className="hidden grid-cols-[minmax(0,1fr)_110px_130px_110px_44px] items-center gap-3 border-b border-line bg-paper-emit px-4 py-2 text-xs font-semibold text-ink-soft md:grid">
                  <span>Sản phẩm</span>
                  <span className="text-right">Đơn giá</span>
                  <span className="text-center">Số lượng</span>
                  <span className="text-right">Thành tiền</span>
                  <span aria-hidden />
                </div>

                {group.items.map((item, idx) => {
                  const image = firstImage(item.sku.images);
                  const productName = pickName(item.sku.product.translations);
                  const brandName = pickName(
                    item.sku.product.brand.translations,
                  );
                  const lineTotal = item.quantity * item.sku.price;
                  const atMax = item.quantity >= item.sku.stock;
                  const pending =
                    (updateMutation.isPending &&
                      updateMutation.variables?.id === item.id) ||
                    (removeMutation.isPending &&
                      removeMutation.variables === item.id);
                  return (
                    <div
                      key={item.id}
                      className={`grid grid-cols-1 items-center gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_110px_130px_110px_44px] ${
                        idx > 0 ? 'border-t border-line' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <ProductImage
                          src={image}
                          alt={productName ?? item.sku.value}
                          className="h-16 w-16 flex-shrink-0 rounded-md border border-line object-cover"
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

                      <p className="tnum text-left text-sm text-ink-soft md:text-right">
                        {formatVND(item.sku.price)}
                      </p>

                      <div className="flex items-center justify-start md:justify-center">
                        <div className="flex items-center rounded-md border border-line-strong">
                          <button
                            className="grid h-8 w-8 place-items-center text-ink transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                            disabled={pending || item.quantity <= 1}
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
                            disabled={pending || atMax}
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
                          className="grid h-8 w-8 place-items-center rounded-md text-ink-soft transition-colors hover:bg-paper-emit hover:text-error disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={pending}
                          onClick={() => removeMutation.mutate(item.id)}
                          aria-label="Xóa khỏi giỏ"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>

          <aside className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)] lg:sticky lg:top-32">
            <h2 className="text-sm font-bold text-ink">Tóm tắt đơn hàng</h2>
            <dl className="mt-4 space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-ink-soft">Số sản phẩm</dt>
                <dd className="tnum text-sm font-semibold text-ink">
                  {items.length}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
                <dt className="text-sm text-ink-soft">Tổng tiền</dt>
                <dd className="tnum text-2xl font-extrabold text-accent">
                  {formatVND(total)}
                </dd>
              </div>
            </dl>
            <Button
              wide
              className="mt-5"
              loading={orderMutation.isPending}
              onClick={() => orderMutation.mutate(items.map((item) => item.id))}
            >
              Đặt hàng
            </Button>
            {itemStockAlert(items) && (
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

function itemStockAlert(
  items: CartControllerGetCart200Item['items'][number][],
): boolean {
  return items.some((item) => item.quantity >= item.sku.stock);
}
