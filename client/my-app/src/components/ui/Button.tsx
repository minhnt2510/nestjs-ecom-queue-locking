import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost';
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
  return (
    <button
      className={clsx(
        'btn',
        variant === 'primary' ? 'btn--primary' : 'btn--ghost',
        wide && 'btn--wide',
        className,
      )}
      data-loading={loading}
      disabled={disabled || loading}
      {...rest}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
}
