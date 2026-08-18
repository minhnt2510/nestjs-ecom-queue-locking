import clsx from 'clsx';

export function ProductImage({
  src,
  alt,
  className,
  iconSize = '1rem',
}: {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number | string;
}) {
  if (src) {
    return <img src={src} alt={alt} className={className} loading="lazy" />;
  }
  return (
    <div
      className={clsx(
        'grid place-items-center bg-paper-emit',
        className,
      )}
      aria-label={alt}
      role="img"
    >
      <span
        className="block rounded-sm bg-line-strong"
        style={{ width: iconSize, height: iconSize }}
        aria-hidden
      />
    </div>
  );
}
