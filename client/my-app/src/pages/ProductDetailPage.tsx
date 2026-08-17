import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft, Minus, Plus, ShoppingCart } from 'lucide-react';
import { errorMessage } from '../auth/AuthContext';
import {
  cartControllerAddItem,
  useProductControllerFindById,
} from '../api/hooks';
import { Button } from '../components/ui/Button';
import { ProductImage } from '../components/ProductImage';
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

  const [selectionOverrides, setSelectionOverrides] = useState<
    Record<number, number>
  >({});
  const [requestedQuantity, setRequestedQuantity] = useState(1);

  const selection = useMemo(() => {
    if (!product) return selectionOverrides;

    return product.variants.reduce<Record<number, number>>((next, variant) => {
      const selectedOptionId = selectionOverrides[variant.id];
      const selectedOptionExists = variant.options.some(
        (option) => option.id === selectedOptionId,
      );
      const defaultOptionId = variant.options[0]?.id;

      if (selectedOptionExists) {
        next[variant.id] = selectedOptionId;
      } else if (defaultOptionId !== undefined) {
        next[variant.id] = defaultOptionId;
      }

      return next;
    }, {});
  }, [product, selectionOverrides]);

  const currentSku = useMemo(() => {
    if (!product) return undefined;
    const selectedIds = Object.values(selection).sort((a, b) => a - b);
    return product.skus.find((sku) => {
      const skuIds = sku.variantOptions
        .map((vo) => vo.variantOption.id)
        .sort((a, b) => a - b);
      return (
        skuIds.length === selectedIds.length &&
        skuIds.every((value, i) => value === selectedIds[i])
      );
    });
  }, [product, selection]);

  const quantity = useMemo(() => {
    if (!currentSku) return Math.max(requestedQuantity, 1);
    if (currentSku.stock <= 0) return 0;

    return Math.min(Math.max(requestedQuantity, 1), currentSku.stock);
  }, [currentSku, requestedQuantity]);

  const addMutation = useMutation({
    mutationFn: ({ skuId, quantity }: { skuId: number; quantity: number }) =>
      cartControllerAddItem({ skuId, quantity }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['GET', '/cart'] });
      toast.success('Đã thêm vào giỏ hàng');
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
        <p className="text-sm text-ink-soft">Đang tải sản phẩm…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="card-hairline flex flex-col items-center gap-4 px-6 py-20 text-center">
          <p className="text-lg font-medium">Không tìm thấy sản phẩm</p>
          <Link to="/products" className="eyebrow text-accent">
            ← Quay lại cửa hàng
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
        <ChevronLeft size={14} aria-hidden /> Quay lại cửa hàng
      </Link>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <div>
          <div className="card-hairline aspect-square overflow-hidden">
            <ProductImage
              src={image}
              alt={name}
              className="h-full w-full object-cover"
            />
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
          <p className="eyebrow">{brandName ?? 'Thương hiệu'}</p>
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
                <span className="badge badge--active">Giảm {discount}%</span>
              </>
            )}
          </div>

          {product.variants.length > 0 && (
            <div className="mt-8 flex flex-col gap-6">
              {product.variants.map((variant) => (
                <div key={variant.id}>
                  <p className="field-label">
                    {variant.name}
                    <span className="ml-2 text-ink-soft">— Chọn 1</span>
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
                            setSelectionOverrides((prev) => ({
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
                onClick={() => setRequestedQuantity(quantity - 1)}
                aria-label="Giảm số lượng"
              >
                <Minus size={14} aria-hidden />
              </button>
              <span className="w-10 text-center font-mono text-base">
                {quantity}
              </span>
              <button
                className="btn btn--ghost btn--sm"
                disabled={!currentSku || quantity >= currentSku.stock}
                onClick={() => setRequestedQuantity(quantity + 1)}
                aria-label="Tăng số lượng"
              >
                <Plus size={14} aria-hidden />
              </button>
            </div>
            {currentSku && (
              <p className="text-xs text-ink-soft">
                Còn <span className="font-mono">{currentSku.stock}</span> sản
                phẩm{currentSku.value !== 'Mặc định' && (
                  <>
                    {' '}
                    — Mã <span className="font-mono">{currentSku.value}</span>
                  </>
                )}
              </p>
            )}
          </div>

          {!currentSku ? (
            <p className="mt-6 text-sm text-error">
              Vui lòng chọn đầy đủ phân loại sản phẩm
            </p>
          ) : outOfStock ? (
            <p className="mt-6 text-sm text-error">Sản phẩm đã hết hàng</p>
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
                Thêm vào giỏ
              </Button>
              <Button
                loading={addMutation.isPending}
                onClick={() => buyNow(currentSku.id)}
              >
                Mua ngay
              </Button>
            </div>
          )}

          {description && (
            <div className="hairline-t mt-10 pt-8">
              <p className="eyebrow">Mô tả</p>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                {description}
              </p>
            </div>
          )}

          <dl className="apparatus mt-10">
            <div className="apparatus-item">
              <dt className="apparatus-key">Mã sản phẩm</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">{product.sku}</dd>
            </div>
            <div className="apparatus-item">
              <dt className="apparatus-key">Danh mục</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">
                {product.categories
                  .map((c) => pickName(c.category.translations))
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
            </div>
            <div className="apparatus-item">
              <dt className="apparatus-key">Ngày đăng</dt>
              <span className="apparatus-line" aria-hidden />
              <dd className="apparatus-val">{formatDateTime(product.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
