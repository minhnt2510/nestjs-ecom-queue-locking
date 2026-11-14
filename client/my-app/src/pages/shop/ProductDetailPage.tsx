import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { postRefFor, rememberPostRef } from '../../lib/postRef';
import { curatorRefFor, rememberCuratorRef } from '../../api/curator';
import { ArrowRight, MapPin, Maximize2, MessageCircle, Minus, Plus, ShoppingCart, Sparkles, Store, X, Zap } from 'lucide-react';
import {
  useProductControllerFindAll,
  useProductControllerFindById,
  usePublicPromotionControllerFlashSale,
  useShopsControllerGetShop,
} from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { useCart } from '../../lib/useCart';
import { Button } from '../../components/ui/Button';
import { ProductCard } from '../../components/ProductCard';
import { ProductImage } from '../../components/ProductImage';
import { ReviewSection } from '../../components/ReviewSection';
import { WishlistButton } from '../../components/WishlistButton';
import { BackInStockButton } from '../../components/BackInStockButton';
import { ProductDescription } from '../../components/product/ProductDescription';
import { SizeGuideButton } from '../../components/product/SizeGuide';
import { sizeGuideKind } from '../../lib/sizeGuides';
import { TrustBadges } from '../../components/product/TrustBadges';
import {
  discountPercent,
  formatDateTime,
  formatVND,
  pickName,
} from '../../lib/format';
import clsx from 'clsx';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  // GĐ7.6: mở từ bài đăng (?ref=post:<id>) → nhớ để quy kết khi thêm giỏ
  const [searchParams] = useSearchParams();
  const refParam = searchParams.get('ref');
  useEffect(() => {
    if (id) {
      rememberPostRef(Number(id), refParam);
      rememberCuratorRef(Number(id), refParam);
    }
  }, [id, refParam]);
  const navigate = useNavigate();
  const { status, user } = useAuth();
  const isSeller = user?.roleId === 2;
  const { addItem, isPending: cartPending } = useCart();
  const productQuery = useProductControllerFindById(Number(id), {
    query: { select: (res) => res.data },
  });
  const product = productQuery.data;
  // GĐ2.8: flash sale đang chạy của sản phẩm (giá sale và suất còn lại theo SKU).
  const flashQuery = usePublicPromotionControllerFlashSale(Number(id), {
    query: { enabled: Number(id) > 0, select: (res) => res.data, refetchInterval: 30_000 },
  });

  const sellerId = product?.createdById;
  const shopQuery = useShopsControllerGetShop(Number(sellerId), {
    query: { enabled: !!sellerId, select: (res) => res.data },
  });
  const shop = shopQuery.data;

  // sản phẩm liên quan — cùng danh mục đầu tiên
  const relatedQuery = useProductControllerFindAll(
    {
      page: 1,
      limit: 7,
      categoryId: product?.categories[0]?.categoryId,
    },
    {
      query: {
        enabled: Boolean(product?.categories[0]),
        select: (res) => res.data,
      },
    },
  );
  const related =
    relatedQuery.data?.data
      .filter((p) => p.id !== product?.id)
      .slice(0, 6) ?? [];

  const [selectionOverrides, setSelectionOverrides] = useState<
    Record<number, number>
  >({});
  const [requestedQuantity, setRequestedQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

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

  // đổi SKU/phân loại → quay về ảnh đầu tiên
  useEffect(() => {
    setActiveImage(0);
  }, [currentSku?.id]);

  const images = useMemo<string[]>(() => {
    const raw = currentSku?.images ?? product?.skus?.[0]?.images;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
        return [raw];
      } catch {
        return [raw];
      }
    }
    return [];
  }, [currentSku, product?.skus]);

  const addToCart = (skuId: number) => {
    if (status === 'guest') {
      toast.info('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng');
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    addItem({
      skuId,
      quantity,
      refPostId: postRefFor(product!.id),
      refCuratorId: curatorRefFor(product!.id),
      product: {
        id: product!.id,
        sku: product!.sku,
        createdById: product!.createdById,
        translations: product!.translations,
        brand: product!.brand,
      },
      sku: {
        id: skuId,
        value: currentSku!.value,
        price: currentSku!.price,
        stock: currentSku!.stock,
        images: images.length > 0 ? images : currentSku!.images,
      },
    });
  };

  const buyNow = (skuId: number) => {
    if (status === 'guest') {
      toast.info('Vui lòng đăng nhập để mua hàng');
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    addToCart(skuId);
    navigate('/cart');
  };

  if (productQuery.isPending) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10">
        <p className="text-sm text-ink-soft">Đang tải sản phẩm…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-10">
        <div className="flex flex-col items-center gap-4 rounded-lg bg-white px-6 py-20 text-center shadow-[var(--shadow-card)]">
          <p className="text-base font-bold text-ink">Không tìm thấy sản phẩm</p>
          <Link to="/products" className="text-sm font-semibold text-accent">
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

  const price = currentSku?.price ?? product.basePrice;
  const originalPrice = product.virtualPrice > price ? product.virtualPrice : (product.virtualPrice > product.basePrice ? product.virtualPrice : 0);
  const discount = originalPrice > 0 ? discountPercent(originalPrice, price) : 0;
  const outOfStock = currentSku ? currentSku.stock <= 0 : false;
  // Chưa xác định được SKU (sản phẩm 1 phân loại "Mặc định" hoặc chưa chọn đủ): hiện flash sale tốt nhất kèm tên phân loại.
  const flash = (flashQuery.data ?? [])
    .flatMap((p) => p.items.map((it) => ({ ...it, endAt: p.endAt, name: p.name })))
    .filter((it) => (currentSku ? it.skuId === currentSku.id : true))
    .sort((a, b) => a.salePrice - b.salePrice)[0];
  const flashSkuLabel =
    flash && !currentSku && product.skus.length > 1
      ? product.skus.find((sku) => sku.id === flash.skuId)?.value
      : undefined;
  const categoryId = product.categories[0]?.categoryId;
  const hasSizes = product.variants.some((v) => sizeGuideKind(v.name, categoryId, name) !== null);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4">
      {/* breadcrumb */}
      <nav
        className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft"
        aria-label="Breadcrumb"
      >
        <Link to="/" className="transition-colors hover:text-accent">
          Trang chủ
        </Link>
        <span aria-hidden>/</span>
        <Link to="/products" className="transition-colors hover:text-accent">
          Sản phẩm
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate font-semibold text-ink">{name}</span>
      </nav>

      <div className="mt-3 grid grid-cols-1 gap-6 rounded-xl bg-white p-4 shadow-xs sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] border border-line/60">
        {/* image: Khung hình 3:4 chuẩn thời trang cao cấp, object-top không bị chặt đầu hay cắt tà váy */}
        <div>
          <div className="group relative aspect-[3/4] sm:aspect-[4/5] overflow-hidden rounded-xl border border-line bg-paper shadow-xs">
            <ProductImage
              src={images[activeImage] || images[0]}
              alt={name}
              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-102"
              iconSize="6rem"
            />
            {/* Nút xem toàn cảnh */}
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-black/70 hover:bg-black/90 px-3 py-1.5 text-xs font-medium text-white shadow-md backdrop-blur-xs transition-all cursor-pointer opacity-80 hover:opacity-100"
              title="Phóng to ảnh"
            >
              <Maximize2 size={13} />
              <span>Xem trọn vẹn</span>
            </button>
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  className={clsx(
                    'aspect-square overflow-hidden rounded-lg border-2 bg-paper transition-all cursor-pointer',
                    activeImage === i
                      ? 'border-accent shadow-xs'
                      : 'border-transparent hover:border-line-strong opacity-75 hover:opacity-100',
                  )}
                  onClick={() => setActiveImage(i)}
                  aria-label={`Xem ảnh ${i + 1}`}
                  aria-current={activeImage === i}
                >
                  <ProductImage src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div>
          {brandName && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold tracking-wide text-ink-soft">
                {brandName}
              </p>
              <WishlistButton productId={product.id} />
            </div>
          )}
          <h1 className="mt-1.5 text-lg font-bold leading-normal text-ink md:text-xl">
            {name}
          </h1>

          {flash && (
            <div className="mt-4 rounded-lg bg-error px-4 py-3 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide">
                  <Zap size={16} aria-hidden /> Flash sale
                </p>
                {flash.endAt && (
                  <p className="text-xs font-semibold opacity-90">Kết thúc {formatDateTime(flash.endAt)}</p>
                )}
              </div>
              {flashSkuLabel && <p className="mt-1 text-xs font-semibold opacity-90">Áp dụng cho phân loại {flashSkuLabel}</p>}
              <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                <span className="tnum text-2xl font-extrabold">{formatVND(flash.salePrice)}</span>
                <span className="tnum text-sm line-through opacity-80">{formatVND(flash.basePrice)}</span>
              </div>
              {flash.remaining > 0 ? (
                <>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/30" aria-hidden>
                    <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (flash.sold / flash.quota) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-xs font-semibold">
                    Còn {flash.remaining}/{flash.quota} suất · tối đa {flash.perUserLimit} suất mỗi người
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs font-semibold">Đã hết suất giá sale, sản phẩm đang bán giá thường.</p>
              )}
            </div>
          )}

          {/* price block */}
          <div className="mt-4 flex flex-wrap items-baseline gap-3 border-b border-line pb-4">
            <span className="tnum text-3xl font-extrabold text-accent">
              {formatVND(price)}
            </span>
            {discount > 0 && originalPrice > 0 && (
              <>
                <span className="tnum text-sm text-ink-soft line-through">
                  {formatVND(originalPrice)}
                </span>
                <span className="rounded-sm bg-accent px-1.5 py-0.5 text-xs font-bold text-white">
                  −{discount}%
                </span>
              </>
            )}
          </div>

          {/* variants */}
          {product.variants.length > 0 && (
            <div className="mt-6 flex flex-col gap-5">
              {product.variants.map((variant) => {
                const selectedOpt = variant.options.find((o) => o.id === selection[variant.id]);
                const guide = sizeGuideKind(variant.name, categoryId, name);
                return (
                  <div key={variant.id} className="rounded-lg border border-line/60 bg-paper-emit/20 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {variant.name}:{' '}
                        <span className="font-bold text-accent">
                          {selectedOpt?.value ?? 'Chưa chọn'}
                        </span>
                      </p>
                      {guide ? (
                        <SizeGuideButton kind={guide} shopId={product.createdById} productId={product.id} />
                      ) : (
                        <span className="text-[11px] font-medium text-ink-soft">
                          {variant.options.length} lựa chọn
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {variant.options.map((option) => {
                        const selected = selection[variant.id] === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            className={clsx(
                              'cursor-pointer rounded-md border px-3.5 py-1.5 text-sm transition-all shadow-2xs',
                              selected
                                ? 'border-accent bg-accent/10 font-bold text-accent ring-1 ring-accent'
                                : 'border-line-strong bg-white text-ink hover:border-accent hover:text-accent active:scale-98',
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
                );
              })}
            </div>
          )}

          {/* quantity */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="flex items-center overflow-hidden rounded-md border border-line-strong">
              <button
                className="grid h-10 w-10 place-items-center text-ink transition-colors hover:bg-paper-emit hover:text-accent active:bg-line disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!currentSku || quantity <= 1}
                onClick={() => setRequestedQuantity(quantity - 1)}
                aria-label="Giảm số lượng"
              >
                <Minus size={14} aria-hidden />
              </button>
              <span className="tnum grid h-10 w-12 place-items-center border-x border-line-strong text-sm font-semibold text-ink">
                {quantity}
              </span>
              <button
                className="grid h-10 w-10 place-items-center text-ink transition-colors hover:bg-paper-emit hover:text-accent active:bg-line disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!currentSku || quantity >= currentSku.stock}
                onClick={() => setRequestedQuantity(quantity + 1)}
                aria-label="Tăng số lượng"
              >
                <Plus size={14} aria-hidden />
              </button>
            </div>
            {currentSku && (
              <div className="flex flex-col gap-0.5">
                <p className="text-xs text-ink-soft">
                  Kho còn: <span className="tnum font-bold text-ink">{currentSku.stock}</span> sản phẩm
                </p>
                {currentSku.value && currentSku.value !== 'Mặc định' && currentSku.value !== 'Tiêu chuẩn' && (
                  <p className="text-[11px] text-ink-soft">
                    Đang chọn: <strong className="text-ink font-semibold">{currentSku.value}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* actions */}
          {isSeller ? (
            <div className="mt-5 space-y-3">
              {product?.createdById === user?.id ? (
                <Link
                  to={`/seller/products/${product.id}/edit`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-accent-strong transition-all"
                >
                  ✏️ Quản lý & Chỉnh sửa sản phẩm này (Kênh Bán)
                </Link>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-center text-xs font-medium text-amber-900 leading-relaxed">
                  ⚠️ <strong>Tài khoản Người bán (Seller):</strong> Bạn không thể đặt mua hàng trên sàn. Vui lòng sử dụng tài khoản Người mua nếu muốn mua sắm.
                </div>
              )}
            </div>
          ) : !currentSku ? (
            <p className="mt-5 text-sm text-error">
              Vui lòng chọn đầy đủ phân loại sản phẩm
            </p>
          ) : outOfStock ? (
            <BackInStockButton skuId={currentSku.id} />
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Button
                  variant="soft"
                  loading={cartPending}
                  onClick={() => addToCart(currentSku.id)}
                >
                  <ShoppingCart size={16} aria-hidden />
                  Thêm vào giỏ hàng
                </Button>
                <Button
                  loading={cartPending}
                  onClick={() => buyNow(currentSku.id)}
                >
                  Mua ngay
                </Button>
              </div>
            </>
          )}

          {/* cam kết dịch vụ của xưởng theo ngành hàng */}
          <TrustBadges categoryId={categoryId} productName={name} hasSizes={hasSizes} />
          </div>
        </div>

        {/* shop info */}
        {shop && (
          <div className="mt-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6 flex flex-col sm:flex-row items-center gap-6">
            <Link to={`/shop/${shop.id}`} className="shrink-0 relative">
              <div className="h-20 w-20 rounded-full overflow-hidden border-2 border-paper-emit grid place-items-center bg-paper-emit">
                {(shop.shopSetting as any)?.logo ? (
                  <img src={(shop.shopSetting as any).logo as string} alt={(shop as any).shopName} className="h-full w-full object-cover" />
                ) : (
                  <Store className="text-ink-soft" size={32} />
                )}
              </div>
            </Link>
            <div className="flex-1 text-center sm:text-left">
              <Link to={`/shop/${shop.id}`} className="text-lg font-bold text-ink hover:text-accent transition-colors">
                {(shop as any).shopName}
              </Link>
              <div className="mt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-ink-soft">
                <span>{(shop.shopSetting as any)?.vacationMode ? '🔴 Đang tạm nghỉ' : '🟢 Đang hoạt động'}</span>
                <span>•</span>
                <span className="flex items-center gap-1 font-semibold text-ink">
                  <MapPin size={13} className="text-accent" />
                  {(shop.shopSetting as any)?.pickupAddress || (shop.shopSetting as any)?.pickupProvinceCode || 'TP. Hồ Chí Minh'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              {status === 'authenticated' && !isSeller && (
                <Link
                  to={`/chat?sellerId=${shop.id}&productId=${product?.id}`}
                  className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-md border border-accent px-6 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft/50"
                >
                  <MessageCircle size={16} aria-hidden />
                  Chat ngay
                </Link>
              )}
              <Link
                to={`/shop/${shop.id}`}
                className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-md bg-paper-emit border border-line px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-line/50"
              >
                <Store size={16} aria-hidden />
                Xem Shop
              </Link>
            </div>
          </div>
        )}

      {/* description */}
      {description && (
        <div className="mt-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="border-b border-line pb-2 text-base font-bold text-ink">
            Mô tả sản phẩm
          </h2>
          <ProductDescription text={description} />
        </div>
      )}

      {/* specs */}
      <div className="mt-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
        <h2 className="border-b border-line pb-2 text-base font-bold text-ink">
          Thông tin chi tiết
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <SpecRow label="Mã sản phẩm" value={product.sku} />
          <SpecRow label="Thương hiệu" value={brandName ?? '—'} />
          <SpecRow
            label="Danh mục"
            value={
              product.categories
                .map((c) => pickName(c.category.translations))
                .filter(Boolean)
                .join(', ') || '—'
            }
          />
          <SpecRow label="Giá gốc" value={formatVND(product.basePrice)} />
          <SpecRow label="Giá bán" value={formatVND(price)} />
          <SpecRow label="Ngày đăng" value={formatDateTime(product.createdAt)} />
        </dl>
      </div>

      <ReviewSection
        productId={product.id}
        productSkuIds={product.skus?.map((s) => s.id)}
        productName={name}
      />

      {related.length > 0 && (
        <section className="mt-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="border-b-0 pb-0 text-base font-bold text-ink">
              Sản phẩm liên quan
            </h2>
            <Link
              to={`/products?categoryId=${product.categories[0]?.categoryId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
            >
              Xem thêm <ArrowRight size={13} aria-hidden />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Modal phóng to ảnh toàn cảnh */}
      {isZoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="relative max-h-[92vh] max-w-4xl overflow-hidden rounded-2xl bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsZoomOpen(false)}
              className="absolute top-4 right-4 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black/90 transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <X size={20} />
            </button>
            <img
              src={images[activeImage] || images[0]}
              alt={name}
              className="max-h-[88vh] w-auto object-contain mx-auto rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-md bg-paper-emit px-3 py-2.5">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tnum font-semibold text-ink">{value}</dd>
    </div>
  );
}
