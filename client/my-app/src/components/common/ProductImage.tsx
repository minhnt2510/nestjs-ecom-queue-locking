import { useState, useEffect } from 'react';
import clsx from 'clsx';
import { ImageOff } from 'lucide-react';
import { tr } from '@/lib/i18n';

/**
 * Trả về ảnh mặc định thẩm mỹ dựa theo tên sản phẩm / danh mục
 * đảm bảo không bao giờ bị ô xám trống hoặc vỡ hình ảnh.
 */
export function getProductFallbackImage(nameOrAlt?: string): string {
  if (!nameOrAlt) return '/uploads/products/decor_ceramics/decor_01.jpg';
  const lower = nameOrAlt.toLowerCase();
  if (lower.includes('thảm') || lower.includes('len cừu')) return '/uploads/products/decor_ceramics/decor_07.jpg';
  if (lower.includes('hộ chiếu') || lower.includes('passport')) return '/uploads/products/leather_bespoke/leather_11.jpg';
  if (lower.includes('ví') || lower.includes('thắt lưng') || lower.includes('balo')) return '/uploads/products/leather_bespoke/leather_08.jpg';
  if (lower.includes('giày') || lower.includes('oxford') || lower.includes('loafer') || lower.includes('chelsea')) return '/uploads/products/leather_bespoke/leather_01.jpg';
  if (lower.includes('đầm') || lower.includes('áo dài') || lower.includes('lụa') || lower.includes('váy')) return '/uploads/products/fashion_silk/silk_05.jpg';
  if (lower.includes('áo thun') || lower.includes('polo')) return '/uploads/products/tshirts/tshirt_01.jpg';
  if (lower.includes('áo sơ mi') || lower.includes('sơ mi')) return '/uploads/products/shirts/shirt_01.jpg';
  if (lower.includes('quần tây') || lower.includes('quần âu')) return '/uploads/products/trousers/trouser_01.jpg';
  if (lower.includes('bút') || lower.includes('kính') || lower.includes('đồng hồ')) return '/uploads/products/metal_pens/pen_01.jpg';
  if (lower.includes('trà')) return '/uploads/products/scent_tea/scent_07.jpg';
  if (lower.includes('nước hoa') || lower.includes('nến') || lower.includes('serum')) return '/uploads/products/scent_tea/scent_01.jpg';
  if (lower.includes('gốm') || lower.includes('bình')) return '/uploads/products/decor_ceramics/decor_04.jpg';
  if (lower.includes('đèn') || lower.includes('nội thất')) return '/uploads/products/decor_ceramics/decor_01.jpg';
  return '/uploads/products/decor_ceramics/decor_01.jpg';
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
  const isTextPlaceholder = !!src && src.startsWith('data:image/svg');
  const initial = (src && src.trim() && src !== 'null' && src !== 'undefined') ? src.trim() : fallback;
  const [currentSrc, setCurrentSrc] = useState<string>(initial);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const valid = (src && src.trim() && src !== 'null' && src !== 'undefined') ? src.trim() : fallback;
    setCurrentSrc(valid);
    setHasError(false);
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
          if (!hasError && currentSrc !== fallback) {
            setHasError(true);
            setCurrentSrc(fallback);
          }
        }}
      />
    </div>
  );
}
