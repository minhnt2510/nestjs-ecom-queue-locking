import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Dialog({ open, title, onClose, children }: DialogProps) {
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
      className="fixed inset-0 z-[400] grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-ink/40"
        onClick={onClose}
        aria-label="Đóng hộp thoại"
        tabIndex={-1}
      />
      <div className="relative w-full max-w-md border border-line-strong bg-paper p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="label-caps text-ink">{title}</p>
          <button
            type="button"
            onClick={onClose}
            className="btn btn--ghost btn--icon"
            aria-label="Đóng"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
