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
      className="fixed inset-0 z-[70] grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
        onClick={onClose}
        aria-label="đóng hộp thoại"
        tabIndex={-1}
      />
      <div className="card-hairline relative w-full max-w-md p-8 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow">{title}</p>
          <button
            type="button"
            onClick={onClose}
            className="btn btn--ghost btn--icon"
            aria-label="đóng"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
