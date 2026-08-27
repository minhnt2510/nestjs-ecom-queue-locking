import clsx from 'clsx';

// demo dùng ảnh trắng placeholder thay vì ảnh sản phẩm thật
export function ProductImage({
  src,
  alt,
  className,
  iconSize = '1rem',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconSize?: number | string;
}) {
  return (
    <div
      className={clsx(
        'relative overflow-hidden bg-white flex items-center justify-center',
        className
      )}
      role="img"
      aria-label={alt}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <span
          className="block rounded-sm border border-line bg-paper-emit"
          style={{ width: iconSize, height: iconSize }}
          aria-hidden
        />
      )}
    </div>
  );
}
