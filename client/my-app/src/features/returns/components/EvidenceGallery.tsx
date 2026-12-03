import { PlayCircle } from 'lucide-react';
import { isVideo, mediaSrc } from '@/utils/media';
import { tr } from '@/lib/i18n';

/** Ảnh/video bằng chứng của yêu cầu trả hàng: bấm để mở bản đầy đủ ở tab mới */
export function EvidenceGallery({ items, size = 64 }: { items: string[]; size?: number }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {items.map((u) => {
        const src = mediaSrc(u);
        return (
          <a key={u} href={src} target="_blank" rel="noreferrer" className="relative block overflow-hidden rounded border border-line bg-black/5" style={{ width: size, height: size }} title={tr('returns.mo_bang_chung')}>
            {isVideo(u) ? (
              <>
                <video src={src} muted preload="metadata" className="h-full w-full object-cover" />
                <PlayCircle size={22} className="absolute inset-0 m-auto text-white drop-shadow" />
              </>
            ) : (
              <img src={src} alt={tr('returns.bang_chung')} className="h-full w-full object-cover" />
            )}
          </a>
        );
      })}
    </div>
  );
}
