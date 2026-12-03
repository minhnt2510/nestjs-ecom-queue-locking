import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { tr } from '@/lib/i18n';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  className?: string;
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-md',
  className = '',
}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[400] grid place-items-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="fixed inset-0 cursor-default bg-ink/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-label={tr('common.dong_hop_thoai')}
        tabIndex={-1}
      />
      <div
        className={`relative w-full ${maxWidth} border border-line-strong bg-paper p-6 sm:p-7 shadow-xl rounded-sm my-8 ${className}`}
      >
        <div className="flex items-center justify-between gap-4 pb-3.5 mb-4 border-b border-line/70">
          <h3 className="font-bold text-sm sm:text-base text-ink tracking-tight font-sans">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="btn btn--ghost btn--icon"
            aria-label={tr('common.dong')}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
