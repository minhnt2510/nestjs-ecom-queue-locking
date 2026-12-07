import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { Ruler, Sparkles, Quote, Check } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { getSizeAdvice, type Fit, type SizeAdviceResult } from '../api';
import { Stars } from './AiBadge';

const FITS: Array<{ value: Fit; label: string }> = [
  { value: 'om', label: 'Ôm gọn' },
  { value: 'vua', label: 'Vừa người' },
  { value: 'rong', label: 'Rộng thoải mái' },
];
const SAVE_KEY = 'vendaria.bodySize';

function loadSaved(): { h: string; w: string; foot: string; fit: Fit } {
  try {
    return { h: '', w: '', foot: '', fit: 'vua', ...JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') };
  } catch {
    return { h: '', w: '', foot: '', fit: 'vua' };
  }
}

/**
 * "AI tư vấn size": nhập chiều cao, cân nặng (giày thêm chiều dài bàn chân) → size gợi ý + lý do + đánh giá có số đo giống bạn.
 * Bấm "Chọn size này" để chọn luôn phân loại trên trang.
 */
export function SizeAdvisor({
  productId,
  variantId,
  isShoe,
  onPick,
}: {
  productId: number;
  variantId: number;
  isShoe: boolean;
  onPick: (variantId: number, optionId: number) => void;
}) {
  const saved = loadSaved();
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(saved.h);
  const [w, setW] = useState(saved.w);
  const [foot, setFoot] = useState(saved.foot);
  const [fit, setFit] = useState<Fit>(saved.fit);
  const mutation = useMutation({ mutationFn: (body: Parameters<typeof getSizeAdvice>[1]) => getSizeAdvice(productId, body) });
  const result: SizeAdviceResult | undefined = mutation.data;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const heightCm = Number(h), weightKg = Number(w), footLengthCm = foot ? Number(foot.replace(',', '.')) : undefined;
    if (!(heightCm >= 100 && heightCm <= 220 && weightKg >= 25 && weightKg <= 200)) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ h, w, foot, fit }));
    } catch {
      /* bỏ qua */
    }
    mutation.mutate({ heightCm, weightKg, footLengthCm, fit, variantId });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-gold/50 bg-gold-soft px-2.5 py-1 text-[11px] font-bold text-gold-strong transition-colors hover:bg-gold/20"
      >
        <Sparkles size={11} aria-hidden /> AI tư vấn size
      </button>

      <Dialog open={open} title="AI tư vấn size cho bạn" onClose={() => setOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          <div className={clsx('grid gap-3', isShoe ? 'grid-cols-3' : 'grid-cols-2')}>
            <NumberField label="Chiều cao" unit="cm" value={h} onChange={setH} placeholder="165" />
            <NumberField label="Cân nặng" unit="kg" value={w} onChange={setW} placeholder="55" />
            {isShoe && <NumberField label="Bàn chân" unit="cm" value={foot} onChange={setFoot} placeholder="25,5" step="0.5" />}
          </div>
          {!isShoe && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink-soft">Bạn thích mặc</p>
              <div className="grid grid-cols-3 gap-2">
                {FITS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFit(f.value)}
                    className={clsx(
                      'cursor-pointer rounded-md border px-2 py-2 text-xs font-semibold transition-colors',
                      fit === f.value ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink hover:border-ink',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isShoe && (
            <p className="flex items-start gap-1.5 text-[11px] text-ink-soft">
              <Ruler size={12} className="mt-0.5 shrink-0" aria-hidden /> Đặt chân lên tờ giấy, đo từ gót tới đầu ngón dài nhất.
            </p>
          )}
          <button type="submit" className="btn btn--primary btn--wide" data-loading={mutation.isPending} disabled={!h || !w || mutation.isPending}>
            <span className="btn-label">Tìm size phù hợp</span>
          </button>
        </form>

        {result && !result.supported && (
          <p className="mt-4 rounded-md bg-paper-emit p-3 text-sm text-ink-soft">
            Sản phẩm này chưa có bảng size để tư vấn. Bạn xem “Bảng size” của shop hoặc nhắn shop nhé.
          </p>
        )}
        {result?.supported && (
          <div className="mt-5 rounded-lg border border-gold/40 bg-gradient-to-br from-gold-soft to-white p-4">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-ink font-display text-2xl font-bold text-gold">
                {result.size}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Size gợi ý</p>
                <p className="mt-0.5 text-sm text-ink">{result.reason}</p>
                <p className="mt-1 text-[11px] text-ink-soft">
                  Độ tin cậy: <span className={clsx('font-bold', result.confidence === 'cao' ? 'text-success' : result.confidence === 'thấp' ? 'text-accent' : 'text-gold-strong')}>{result.confidence}</span>
                </p>
              </div>
            </div>
            {result.evidence.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-gold/30 pt-3">
                <li className="text-[11px] font-semibold text-ink-soft">Người mua có số đo giống bạn:</li>
                {result.evidence.map((e) => (
                  <li key={e.reviewId} className="flex gap-2 text-xs text-ink">
                    <Quote size={12} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                    <span>
                      {e.text} <span className="text-ink-soft">— {e.author}</span> <Stars value={e.rating} size={9} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {result.optionId != null && (
              <button
                type="button"
                className="btn btn--primary btn--sm mt-4"
                onClick={() => {
                  onPick(result.variantId, result.optionId!);
                  setOpen(false);
                }}
              >
                <Check size={14} aria-hidden />
                <span className="btn-label">Chọn size {result.size}</span>
              </button>
            )}
          </div>
        )}
        {mutation.isError && <p className="mt-3 text-sm text-error">Chưa tư vấn được, bạn thử lại nhé.</p>}
      </Dialog>
    </>
  );
}

function NumberField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  step = '1',
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  step?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink-soft">{label}</span>
      <span className="flex items-center rounded-md border border-line-strong bg-white px-3 focus-within:border-ink">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent py-2.5 text-sm text-ink outline-none"
          required={unit !== 'cm' || label !== 'Bàn chân'}
        />
        <span className="text-xs text-ink-soft">{unit}</span>
      </span>
    </label>
  );
}
