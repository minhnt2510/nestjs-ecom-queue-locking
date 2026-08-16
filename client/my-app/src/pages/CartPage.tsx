import type { CSSProperties } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { errorMessage } from '../auth/AuthContext';
import {
  cartControllerRemoveItem,
  cartControllerUpdateItem,
  useCartControllerGetCart,
} from '../api/hooks';
import { orderControllerCreate } from '../api/hooks';
import type { CartControllerGetCart200Item } from '../api/hooks';
import { Button } from '../components/ui/Button';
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
      toast.success('đã xóa khỏi giỏ hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const orderMutation = useMutation({
    mutationFn: (cartItemIds: number[]) =>
      orderControllerCreate({ cartItemIds }),
    onSuccess: ({ data }) => {
      invalidateCart();
      queryClient.invalidateQueries({ queryKey: ['/orders'] });
      toast.success('đã tạo đơn hàng');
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
    const next = Math.min(
      Math.max(item.quantity + delta, 1),
      item.sku.stock,
    );
    if (next !== item.quantity) {
      updateMutation.mutate({ id: item.id, quantity: next });
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <div
        className="reveal"
        style={{ '--reveal-delay': '0ms' } as CSSProperties}
      >
        <p className="eyebrow">giỏ hàng</p>
        <h1 className="display mt-6">
          sẵn sàng <em>đặt hàng</em>
        </h1>
        <p className="lede mt-6">
          {items.length > 0
            ? `${groups.length} cửa hàng — ${items.length} sản phẩm`
            : 'cửa hàng của bạn'}
        </p>
      </div>

      {cartQuery.isPending ? (
        <p className="mt-12 text-sm text-ink-soft">đang tải giỏ hàng…</p>
      ) : items.length === 0 ? (
        <div className="card-hairline mt-12 flex flex-col items-center gap-6 px-6 py-20 text-center">
          <ShoppingCart size={40} className="text-ink-soft" aria-hidden />
          <p className="text-lg font-medium">giỏ hàng đang trống</p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
            chưa có sản phẩm nào trong giỏ. quay lại mua sắm để bắt đầu.
          </p>
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 items-start gap-10 md:grid-cols-[7fr_5fr]">
          <div className="flex flex-col gap-8">
            {groups.map((group) => (
              <section key={group.shopId} className="card-hairline overflow-hidden">
                <header className="flex items-baseline justify-between gap-4 border-b border-line px-6 py-4">
                  <h2 className="font-display text-lg">{group.shopName}</h2>
                  <span className="eyebrow">
                    {group.items.length} sản phẩm
                  </span>
                </header>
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
                  className={`flex flex-wrap items-center gap-6 px-6 py-5 ${
                    idx > 0 ? 'hairline-t' : ''
                  }`}
                >
                  {image ? (
                    <img
                      src={image}
                      alt={productName ?? item.sku.value}
                      className="h-20 w-20 flex-shrink-0 rounded-md border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-md border border-line bg-paper-emit text-xs text-ink-soft">
                      chưa có ảnh
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg leading-snug">
                      {productName ?? item.sku.product.sku}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      {brandName ? `${brandName} · ` : ''}
                      <span className="font-mono">{item.sku.value}</span>
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {formatVND(item.sku.price)} mỗi sản phẩm
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        className="btn btn--ghost btn--sm"
                        disabled={pending || item.quantity <= 1}
                        onClick={() => step(item, -1)}
                        aria-label="giảm số lượng"
                      >
                        <Minus size={14} aria-hidden />
                      </button>
                      <span className="w-8 text-center font-mono text-sm">
                        {item.quantity}
                      </span>
                      <button
                        className="btn btn--ghost btn--sm"
                        disabled={pending || atMax}
                        onClick={() => step(item, 1)}
                        aria-label="tăng số lượng"
                      >
                        <Plus size={14} aria-hidden />
                      </button>
                    </div>
                    <p className="w-28 text-right font-mono text-sm">
                      {formatVND(lineTotal)}
                    </p>
                    <button
                      className="btn btn--ghost btn--icon"
                      disabled={pending}
                      onClick={() => removeMutation.mutate(item.id)}
                      aria-label="xóa khỏi giỏ"
                    >
                      <Trash2 size={14} aria-hidden />
                    </button>
                  </div>
                </div>
              );
            })}
              </section>
            ))}
          </div>

          <aside className="card-hairline sticky top-24 p-8">
            <p className="eyebrow">tóm tắt</p>
            <dl className="mt-6 space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-ink-soft">số sản phẩm</dt>
                <dd className="font-mono text-sm">{items.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 hairline-t pt-4">
                <dt className="text-sm text-ink-soft">tổng tiền</dt>
                <dd className="font-mono text-lg font-semibold">
                  {formatVND(total)}
                </dd>
              </div>
            </dl>
            <Button
              wide
              className="mt-8"
              loading={orderMutation.isPending}
              onClick={() =>
                orderMutation.mutate(items.map((item) => item.id))
              }
            >
              đặt hàng
            </Button>
            {itemStockAlert(items) && (
              <p className="mt-4 text-xs leading-relaxed text-ink-soft">
                một số sản phẩm đang chạm giới hạn tồn kho.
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
