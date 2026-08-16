import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft, ImageIcon, Minus, Plus, ShoppingCart } from 'lucide-react';
import { errorMessage } from '../auth/AuthContext';
import {
  cartControllerAddItem,
  useProductControllerFindById,
} from '../api/hooks';
import { Button } from '../components/ui/Button';
import { formatDateTime, formatVND, pickName } from '../lib/format';
import clsx from 'clsx';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const productQuery = useProductControllerFindById(Number(id), {
    query: { select: (res) => res.data },
  });
  const product = productQuery.data;

  const [selection, setSelection] = useState<Record<number, number>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelection((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const variant of product.variants) {
          if (next[variant.id] === undefined && variant.options.length > 0) {
            next[variant.id] = variant.options[0].id;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [product]);

  const currentSku = useMemo(() => {
    if (!product) return undefined;
    const selectedIds = Object.values(selection).sort();
    return product.skus.find((sku) => {
      const skuIds = sku.variantOptions
        .map((vo) => vo.variantOption.id)
        .sort();
      return (
        skuIds.length === selectedIds.length &&
        skuIds.every((value, i) => value === selectedIds[i])
      );
    });
  }, [product, selection]);

  useEffect(() => {
    if (currentSku) setQuantity((q) => Math.min(Math.max(q, 1), currentSku.stock));
  }, [currentSku]);

  const addMutation = useMutation({
    mutationFn: ({ skuId, quantity }: { skuId: number; quantity: number }) =>
      cartControllerAddItem({ skuId, quantity }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['GET', '/cart'] });
      toast.success('đã thêm vào giỏ hàng');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const buyNow = (skuId: number) => {
    addMutation.mutate(
      { skuId, quantity },
      {
        onSuccess: () => navigate('/cart'),
      },
    );
  };

  if (productQuery.isPending) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-16">
        <p className="text-sm text-ink-soft">đang tải sản phẩm…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="card-hairline flex flex-col items-center gap-4 px-6 py-20 text-center">
          <p className="text-lg font-medium">không tìm thấy sản phẩm</p>
          <Link to="/products" className="eyebrow text-accent">
            ← quay lại cửa hàng
          </Link>
        </div>
      </div>
    );
  }

  const name = pickName(product.translations) ?? product.sku;
  const brandName = pickName(product.brand.translations);
  const description =
    product.translations.find((t) => t.language.code === 'vi')?.description ??
    product.translations[0]?.description;
  const images = (
    currentSku?.images ??
    product.skus[0]?.images ??
    []
  ) as string[];
  const image = images[0];
  const discount =
    product.virtualPrice < product.basePrice
      ? Math.round((1 - product.virtualPrice / product.basePrice) * 100)
      : 0;
  const outOfStock = currentSku ? currentSku.stock <= 0 : false;

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16">
      <Link
        to="/products"
        className="eyebrow inline-flex items-center gap-2 text-accent"
      >
        <ChevronLeft size={14} aria-hidden /> quay lại cửa hàng
      </Link>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <div>
          <div className="card-hairline flex aspect-square items-center justify-center overflow-hidden">
            {image ? (
              <img src={image} alt={name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-paper-emit">
                <ImageIcon size={48} className="text-ink-soft/60" aria-hidden />
                <span className="eyebrow text-ink-soft/60">ảnh mô phỏng</span>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {images.map((src, i) => (
                <div
                  key={i}
                  className="card-hairline aspect-square overflow-hidden"
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="eyebrow">{brandName ?? 'thương hiệu'}</p>
          <h1 className="mt-3 text-2xl leading-tight tracking-tight md:text-3xl">
            {name}
          </h1>

          <div className="card-hairline mt-6 flex flex-wrap items-baseline gap-4 p-6">
            <span className="font-mono text-2xl font-semibold">
              {formatVND(currentSku?.price ?? product.virtualPrice)}
            </span>
            {discount > 0 && (
              <>
                <span className="text-sm text-ink-soft line-through">
                  {formatVND(product.basePrice)}
                </span>
                <span className="badge badge--active">giảm {discount}%</span>
              </>
            )}
          </div>

          {product.variants.length > 0 && (
            <div className="mt-8 flex flex-col gap-6">
              {product.variants.map((variant) => (
                <div key={variant.id}>
                  <p className="field-label">
                    {variant.name}
                    <span className="ml-2 text-ink-soft">— chọn 1</span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {variant.options.map((option) => {
                      const selected = selection[variant.id] === option.id;
                      return (
                        <button
                          key={option.id}
                          className={clsx(
                            'btn btn--sm',
                            selected ? 'btn--primary' : 'btn--ghost',
                          )}
                          onClick={() =>
                            setSelection((prev) => ({
                              ...prev,
                              [variant.id]: option.id,
                            }))
                          }
                        >
                          {option.value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <button
                className="btn btn--ghost btn--sm"
                disabled={!currentSku || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(q - 1, 1))}
                aria-label="giảm số lượng"
              >
                <Minus size={14} aria-hidden />
              </button>
              <span className="w-10 text-center font-mono text-base">
                {quantity}
              </span>
              <button
                className="btn btn--ghost btn--sm"
                disabled={!currentSku || quantity >= currentSku.stock}
                onClick={() =>
                  setQuantity((q) =>
                    currentSku ? Math.min(q + 1, currentSku.stock) : q,
                  )
                }
                aria-label="tăng số lượng"
              >
                <Plus size={14} aria-hidden />
              </button>
            </div>
            {currentSku && (
              <p className="text-xs text-ink-soft">
                còn <span className="font-mono">{currentSku.stock}</span> sản
                phẩm{currentSku.value !== 'Mặc định' && (
                  <>
                    {' '}
                    — mã <span className="font-mono">{currentSku.value}</span>
                  </>
                )}
              </p>
            )}
          </div>

          {!currentSku ? (
            <p className="mt-6 text-sm text-error">
              vui lòng chọn đầy đủ phân loại sản phẩm
            </p>
          ) : outOfStock ? (
            <p className="mt-6 text-sm text-error">sản phẩm đã hết hàng</p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="ghost"
                loading={addMutation.isPending}
                onClick={() =>
                  addMutation.mutate({
                    skuId: currentSku.id,
                    quantity,
                  })
                }
              >
                <ShoppingCart size={16} aria-hidden />
                thêm vào giỏ
              </Button>
              <Button
                loading={addMutation.isPending}
                onClick={() => buyNow(currentSku.id)}
              >
                mua ngay
              </Button>
            </div>
          )}

          {description && (
            <div className="hairline-t mt-10 pt-8">
              <p className="eyebrow">mô tả</p>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                {description}
              </p>
            </div>
          )}

          <dl className="apparatus mt-10">
            <div className="apparatus-item">
              <dt className="apparatus-key">mã sản phẩm</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">{product.sku}</dd>
            </div>
            <div className="apparatus-item">
              <dt className="apparatus-key">danh mục</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">
                {product.categories
                  .map((c) => pickName(c.category.translations))
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
            </div>
            <div className="apparatus-item">
              <dt className="apparatus-key">ngày đăng</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">{formatDateTime(product.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
