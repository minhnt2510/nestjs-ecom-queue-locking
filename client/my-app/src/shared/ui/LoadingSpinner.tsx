import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

interface LoadingSpinnerProps {
  className?: string;
  size?: number | 'sm' | 'md' | 'lg';
}

export function LoadingSpinner({
  className = 'min-h-[50vh]',
  size = 32,
}: LoadingSpinnerProps) {
  const pixelSize =
    typeof size === 'number'
      ? size
      : size === 'sm'
      ? 16
      : size === 'lg'
      ? 40
      : 24;

  return (
    <div className={clsx('flex items-center justify-center p-6', className)}>
      <Loader2 size={pixelSize} className="animate-spin text-accent" />
    </div>
  );
}
