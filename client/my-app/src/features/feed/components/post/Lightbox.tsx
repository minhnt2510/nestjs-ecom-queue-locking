import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { tr } from '@/lib/i18n';
/* ── Lightbox Modal ── */
export interface LightboxProps {
  items: { type: 'image' | 'video'; src: string; poster?: string }[];
  startIndex: number;
  onClose: () => void;
}

export function Lightbox({ items, startIndex, onClose }: LightboxProps) {
  const [idx, setIdx] = useState(startIndex);
  const videoRef = useRef<HTMLVideoElement>(null);
  const current = items[idx];

  const count = items.length;
  const prev = useCallback(() => setIdx((i) => (i - 1 + count) % count), [count]);
  const next = useCallback(() => setIdx((i) => (i + 1) % count), [count]);

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, prev, next]);

  // Auto-play video when switching
  useEffect(() => {
    if (current.type === 'video' && videoRef.current) {
      videoRef.current.load();
      videoRef.current.play().catch(() => {});
    }
  }, [idx, current.type]);

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/92 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Close */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        aria-label={tr('feed.dong')}
      >
        <X size={22} />
      </button>

      {/* Prev */}
      {items.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); prev(); }}
          className="absolute left-3 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        >
          <ChevronLeft size={26} />
        </button>
      )}

      {/* Media */}
      <div
        className="max-w-[90vw] max-h-[90vh] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {current.type === 'image' ? (
          <img
            src={current.src}
            alt="Lightbox"
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-sm shadow-2xl"
            draggable={false}
          />
        ) : (
          <video
            ref={videoRef}
            src={current.src}
            poster={current.poster}
            controls
            autoPlay
            className="max-w-[90vw] max-h-[90vh] rounded-sm shadow-2xl"
            style={{ maxWidth: '90vw', maxHeight: '90vh' }}
          />
        )}
      </div>

      {/* Next */}
      {items.length > 1 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); next(); }}
          className="absolute right-3 z-10 text-white/80 hover:text-white bg-black/40 rounded-full p-1.5 cursor-pointer"
        >
          <ChevronRight size={26} />
        </button>
      )}

      {/* Dots */}
      {items.length > 1 && (
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => { e.stopPropagation(); setIdx(i); }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
