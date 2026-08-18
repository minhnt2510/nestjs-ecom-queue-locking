import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'soft' | 'invert';
  loading?: boolean;
  wide?: boolean;
}

export function Button({
  variant = 'primary',
  loading = false,
  wide = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === 'primary'
      ? 'btn--primary'
      : variant === 'soft'
        ? 'btn--soft'
        : variant === 'invert'
          ? 'btn--invert'
          : 'btn--ghost';
  return (
    <button
      className={clsx('btn', variantClass, wide && 'btn--wide', className)}
      data-loading={loading}
      disabled={disabled || loading}
      {...rest}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
}
