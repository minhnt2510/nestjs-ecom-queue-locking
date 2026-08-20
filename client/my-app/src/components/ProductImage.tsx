import clsx from 'clsx';

// demo dùng ảnh trắng placeholder thay vì ảnh sản phẩm thật
export function ProductImage({
  alt,
  className,
  iconSize = '1rem',
}: {
  alt: string;
  className?: string;
  iconSize?: number | string;
}) {
  return (
    <div
      className={clsx('grid place-items-center bg-white', className)}
      role="img"
      aria-label={alt}
    >
      <span
        className="block rounded-sm border border-line bg-paper-emit"
        style={{ width: iconSize, height: iconSize }}
        aria-hidden
      />
    </div>
  );
}
