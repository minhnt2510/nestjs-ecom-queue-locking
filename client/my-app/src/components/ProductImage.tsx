import clsx from 'clsx';
import { ImageIcon } from 'lucide-react';

export function ProductImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (src) {
    return <img src={src} alt={alt} className={className} loading="lazy" />;
  }
  return (
    <div
      className={clsx(
        'flex items-center justify-center bg-paper-emit',
        'bg-[radial-gradient(ellipse_at_center,color-mix(in_oklch,var(--ink)_5%,transparent),transparent_65%)]',
        className,
      )}
      aria-label={alt}
      role="img"
    >
      <ImageIcon size={28} strokeWidth={1} className="text-ink-soft/40" />
    </div>
  );
}
