import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Hộp thoại rộng cho form khuyến mãi (bảng SKU flash sale cần chỗ). */
export /** Hộp thoại rộng cho form khuyến mãi (bảng SKU flash sale cần chỗ). */
function WideDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[400] grid place-items-center p-4">
      <button type="button" aria-label="Đóng" className="absolute inset-0 cursor-default bg-ink/40" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-line-strong bg-paper p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="label-caps text-ink">{title}</p>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Đóng">
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
