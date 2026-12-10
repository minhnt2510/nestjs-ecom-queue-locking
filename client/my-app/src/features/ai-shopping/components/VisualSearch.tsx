import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { Camera, ImagePlus, RefreshCw, Sparkles } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';
import { fetchProductsByIds, visualSearch } from '../api';
import { AiBadge } from './AiBadge';

/** Thu nhỏ ảnh ở trình duyệt (cạnh dài 384px, JPEG) để gửi nhanh, nhẹ. */
async function downscale(file: File, max = 384): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Nút máy ảnh trong ô tìm kiếm → hộp thoại tải ảnh → sản phẩm giống nhất. */
export function VisualSearchButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={clsx('grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft transition-colors hover:bg-paper-emit hover:text-accent', className)}
        title="Tìm bằng hình ảnh"
        aria-label="Tìm bằng hình ảnh"
      >
        <Camera size={18} aria-hidden />
      </button>
      {open && <VisualSearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function VisualSearchDialog({ onClose }: { onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [dragging, setDragging] = useState(false);
  const mutation = useMutation({
    mutationFn: async ({ image, hint }: { image: string; hint: string }) => {
      const res = await visualSearch(image, hint);
      return { ...res, products: await fetchProductsByIds(res.items.map((i) => i.id)) };
    },
  });

  const pick = async (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const image = await downscale(file);
    setPreview(image);
    mutation.mutate({ image, hint });
  };
  const onFile = (e: ChangeEvent<HTMLInputElement>) => pick(e.target.files?.[0]);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files?.[0]);
  };

  return (
    <Dialog open title="Tìm sản phẩm bằng hình ảnh" onClose={onClose} maxWidth="max-w-4xl">
      <div className="grid gap-5 md:grid-cols-[260px_1fr]">
        <div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={clsx(
              'relative grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-lg border-2 border-dashed transition-colors',
              dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-paper-emit hover:border-ink',
            )}
          >
            {preview ? (
              <img src={preview} alt="Ảnh bạn tải lên" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-ink-soft">
                <ImagePlus size={28} className="text-ink" aria-hidden />
                <span className="font-semibold text-ink">Chọn hoặc kéo thả ảnh</span>
                <span className="text-xs">Ảnh chụp sản phẩm, ảnh lưu từ mạng… (JPG, PNG)</span>
              </span>
            )}
            {preview && (
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink shadow">
                <RefreshCw size={11} aria-hidden /> Đổi ảnh
              </span>
            )}
          </button>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Gợi ý thêm (không bắt buộc)</span>
            <input
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              onKeyDown={(e) => {
                // Hộp thoại nằm trong form tìm kiếm: chặn Enter để không gửi form ngoài
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (preview) mutation.mutate({ image: preview, hint });
              }}
              maxLength={80}
              placeholder="vd: túi da, màu nâu"
              className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </label>
          {preview && (
            <button type="button" className="btn btn--ghost btn--sm mt-2 w-full" onClick={() => mutation.mutate({ image: preview, hint })}>
              <span className="btn-label">Tìm lại</span>
            </button>
          )}
        </div>

        <div className="min-w-0">
          {!preview && (
            <div className="grid h-full place-items-center rounded-lg bg-paper-emit/60 p-8 text-center text-sm text-ink-soft">
              <p>
                <Sparkles size={18} className="mx-auto mb-2 text-gold" aria-hidden />
                AI so sánh màu sắc, kiểu dáng trong ảnh với hàng trên sàn để tìm món giống nhất.
              </p>
            </div>
          )}
          {mutation.isPending && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[3/5] animate-pulse rounded-md bg-paper-emit" />
              ))}
            </div>
          )}
          {mutation.isError && <p className="text-sm text-error">Không đọc được ảnh này, bạn thử ảnh khác nhé.</p>}
          {mutation.data && (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                <AiBadge rule={!mutation.data.usedAi} />
                {mutation.data.detected ? (
                  <span className="text-ink">
                    AI nhận ra: <b>{mutation.data.detected}</b>
                    {mutation.data.category ? <> · danh mục <b>{mutation.data.category}</b></> : null}
                  </span>
                ) : mutation.data.category ? (
                  <span className="text-ink">
                    Đoán loại hàng: <b>{mutation.data.category}</b>
                  </span>
                ) : (
                  <span className="text-ink-soft">Sắp xếp theo độ giống màu sắc và bố cục</span>
                )}
              </div>
              {mutation.data.products.length ? (
                <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3" onClick={onClose}>
                  {mutation.data.products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink-soft">Chưa tìm thấy sản phẩm giống. Thử thêm gợi ý bằng chữ, ví dụ “túi da”.</p>
              )}
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
