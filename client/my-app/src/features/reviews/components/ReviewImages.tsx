import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { mediaSrc, uploadEvidence } from '@/utils/media';
import { tr } from '@/lib/i18n';

export const REVIEW_MAX_IMAGES = 5;
const REVIEW_MAX_MB = 5;

/** UC16: hàng ảnh đính kèm của một đánh giá; bấm để mở ảnh gốc. */
export function ReviewImageStrip({ images, size = 72 }: { images?: string[] | null; size?: number }) {
  if (!images?.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {images.map((url) => (
        <a key={url} href={mediaSrc(url)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-line">
          <img src={mediaSrc(url)} alt={tr('reviews.anh_nguoi_mua_dinh_kem')} loading="lazy" className="object-cover" style={{ width: size, height: size }} />
        </a>
      ))}
    </div>
  );
}

/** UC16: chọn và tải ảnh cho đánh giá (chỉ ảnh, tối đa 5 ảnh, mỗi ảnh ≤ 5 MB). */
export function ReviewImagePicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const pick = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const room = REVIEW_MAX_IMAGES - value.length;
    if (files.length > room) toast.error(`Chỉ đính kèm tối đa ${REVIEW_MAX_IMAGES} ảnh.`);
    const accepted = files.slice(0, room).filter((f) => {
      if (!f.type.startsWith('image/')) {
        toast.error(`"${f.name}" không phải ảnh.`);
        return false;
      }
      if (f.size > REVIEW_MAX_MB * 1024 * 1024) {
        toast.error(`"${f.name}" lớn hơn ${REVIEW_MAX_MB} MB.`);
        return false;
      }
      return true;
    });
    if (!accepted.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadEvidence(accepted);
      onChange([...value, ...uploaded.filter((u) => u.kind === 'image').map((u) => u.url)]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {value.map((url) => (
          <div key={url} className="relative h-16 w-16 overflow-hidden rounded-md border border-line">
            <img src={mediaSrc(url)} alt={tr('reviews.anh_dinh_kem')} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={tr('reviews.bo_anh')}
              className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white"
              onClick={() => onChange(value.filter((u) => u !== url))}
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {value.length < REVIEW_MAX_IMAGES && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="grid h-16 w-16 place-items-center rounded-md border border-dashed border-line-strong text-ink-soft transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
            aria-label={tr('reviews.them_anh')}
          >
            {uploading ? <span className="text-[10px]">{tr('reviews.dang_tai')}</span> : <ImagePlus size={18} />}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        {tr('reviews.them_anh_thuc_te_toi_da')} {REVIEW_MAX_IMAGES} {tr('reviews.anh_moi_anh')} {REVIEW_MAX_MB} MB).
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        multiple
        hidden
        onChange={(e) => void pick(e.target.files)}
      />
    </div>
  );
}
