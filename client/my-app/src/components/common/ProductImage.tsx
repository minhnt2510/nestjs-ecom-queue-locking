import { useState, useEffect } from 'react';
import clsx from 'clsx';
import { ImageOff } from 'lucide-react';
import { tr } from '@/lib/i18n';

/** Ảnh giữ chỗ trung tính ("Chưa có ảnh") khi không đoán chắc được loại hàng. */
export const NO_PRODUCT_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>';

/** Quy tắc ảnh dự phòng: chỉ dùng thư mục ảnh đúng loại hàng; thứ tự quan trọng ("Bút Dạ Kính" là bút, "Mặt Kính Sapphire" là đồng hồ). */
const FALLBACK_RULES: Array<[RegExp, string]> = [
  [/\bbút\b/, '/uploads/products/metal_pens/pen_01.jpg'],
  [/đồng hồ/, '/uploads/products/watches/watch_01.jpg'],
  [/^kính|kính (mát|râm|phi công)/, '/uploads/products/sunglasses/glass_01.jpg'],
  [/giày|oxford|loafer|chelsea|derby/, '/uploads/products/leather_bespoke/leather_01.jpg'],
  [/áo thun|polo/, '/uploads/products/tshirts/tshirt_01.jpg'],
  [/sơ mi/, '/uploads/products/shirts/shirt_01.jpg'],
  [/quần (tây|âu|jeans|kaki)/, '/uploads/products/trousers/trouser_01.jpg'],
  [/đầm|váy|áo dài/, '/uploads/products/fashion_silk/silk_01.jpg'],
  [/serum|tinh chất|kem dưỡng|kem chống nắng|toner/, '/uploads/products/skincare_serum/serum_01.jpg'],
  [/nước hoa/, '/uploads/products/scent_tea/scent_01.jpg'],
  [/nến thơm/, '/uploads/products/scent_tea/scent_04.jpg'],
  [/bình|lọ hoa/, '/uploads/products/decor_ceramics/decor_04.jpg'],
];

/**
 * Ảnh dự phòng khi sản phẩm chưa có ảnh hoặc ảnh lỗi: chỉ dùng ảnh đúng loại hàng,
 * không đoán được thì hiện khung "Chưa có ảnh" thay vì ảnh của một món khác (gây hiểu nhầm tiêu đề sai).
 */
export function getProductFallbackImage(nameOrAlt?: string): string {
  const lower = (nameOrAlt ?? '').toLowerCase().normalize('NFC');
  return FALLBACK_RULES.find(([re]) => re.test(lower))?.[1] ?? NO_PRODUCT_IMAGE;
}

export function ProductImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const fallback = getProductFallbackImage(alt);
  // Ảnh giữ chỗ dạng chữ (SVG sinh tự động) hiển thị rất xấu khi thu nhỏ → dùng khung trống trung tính
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const hasSrc = !!src && !!src.trim() && src !== 'null' && src !== 'undefined';
  const isTextPlaceholder =
    fallbackFailed ||
    (hasSrc && src!.startsWith('data:image/svg')) ||
    (!hasSrc && fallback.startsWith('data:'));
  const initial = (src && src.trim() && src !== 'null' && src !== 'undefined') ? src.trim() : fallback;
  const [currentSrc, setCurrentSrc] = useState<string>(initial);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const valid = (src && src.trim() && src !== 'null' && src !== 'undefined') ? src.trim() : fallback;
    setCurrentSrc(valid);
    setHasError(false);
    setFallbackFailed(valid.startsWith('data:image/svg'));
  }, [src, fallback]);

  if (isTextPlaceholder) {
    return (
      <div
        className={clsx('relative flex flex-col items-center justify-center gap-1.5 overflow-hidden bg-paper-emit text-ink-soft/70', className)}
        role="img"
        aria-label={alt}
      >
        <ImageOff size={22} aria-hidden />
        <span className="text-xs">{tr('common.chua_co_anh')}</span>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'relative overflow-hidden bg-paper-emit flex items-center justify-center',
        className
      )}
      role="img"
      aria-label={alt}
    >
      <img
        src={hasError ? fallback : currentSrc}
        alt={alt}
        className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200"
        loading="lazy"
        onError={() => {
          if (!hasError && currentSrc !== fallback && !fallback.startsWith('data:')) {
            setHasError(true);
            setCurrentSrc(fallback);
          } else {
            setFallbackFailed(true);
          }
        }}
      />
    </div>
  );
}
