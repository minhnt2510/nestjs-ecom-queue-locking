/**
 * Tư vấn size từ chiều cao, cân nặng (và chiều dài bàn chân với giày), đối chiếu các size shop đang bán
 * và các đánh giá có ghi số đo. Hàm thuần để unit test.
 */
import { clip, foldVietnamese } from './text.js';

export type SizeKind = 'letter' | 'waist' | 'shoe';
export type Fit = 'om' | 'vua' | 'rong';

export interface SizeAdviceInput {
  heightCm: number;
  weightKg: number;
  footLengthCm?: number;
  fit?: Fit;
}

export interface SizeAdvice {
  kind: SizeKind;
  size: string;
  /** Size kế bên nếu khách thích mặc khác đi */
  alternative: string | null;
  confidence: 'cao' | 'vừa' | 'thấp';
  reason: string;
  evidence: Array<{ reviewId: number; author: string; rating: number; text: string }>;
}

const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

/** Nhận dạng loại size từ các lựa chọn của phân loại "Size". */
export function detectSizeKind(options: string[]): SizeKind | null {
  const norm = options.map((o) => o.trim().toUpperCase());
  if (norm.filter((o) => LETTERS.includes(o.replace(/\s.*$/, ''))).length >= 2) return 'letter';
  const nums = norm.map((o) => Number.parseFloat(o)).filter((n) => Number.isFinite(n));
  if (nums.length >= 2) {
    if (nums.every((n) => n >= 34 && n <= 48)) return 'shoe';
    if (nums.every((n) => n >= 24 && n <= 40)) return 'waist';
  }
  return null;
}

/** Chỉ số cơ thể quy đổi ra size chữ: cân nặng là chính, chiều cao điều chỉnh. */
function letterIndex(h: number, w: number): number {
  const score = w + (h - 165) * 0.2;
  // XS < 43 ≤ S < 50 ≤ M < 59 ≤ L < 73 ≤ XL < 84 ≤ XXL < 94 ≤ 3XL (bảng size unisex phổ biến ở VN)
  const bounds = [43, 50, 59, 73, 84, 94];
  const i = bounds.findIndex((b) => score < b);
  return i === -1 ? LETTERS.length - 1 : i;
}

/** Vòng eo (inch) ước theo cân nặng, chiều cao. */
function waistInch(h: number, w: number): number {
  return Math.round(24 + (w - 44) / 3.6 - (h - 165) / 25);
}

/** Size giày EU theo chiều dài bàn chân (cm). Không có thì ước theo chiều cao. */
function shoeSize(foot: number): number {
  return Math.round((foot + 1) * 1.5 + 1);
}

function nearest(options: string[], target: number, parse: (o: string) => number): string {
  return [...options].sort((a, b) => Math.abs(parse(a) - target) - Math.abs(parse(b) - target))[0];
}

export function adviseSize(
  options: string[],
  input: SizeAdviceInput,
  reviews: Array<{ id: number; author: string; rating: number; content: string }>,
): SizeAdvice | null {
  const kind = detectSizeKind(options);
  if (!kind) return null;
  const { heightCm: h, weightKg: w, fit = 'vua' } = input;
  const shift = fit === 'om' ? -1 : fit === 'rong' ? 1 : 0;
  let size: string;
  let alternative: string | null = null;
  let reason: string;
  let confidence: SizeAdvice['confidence'] = 'vừa';

  if (kind === 'letter') {
    const available = options.filter((o) => LETTERS.includes(o.trim().toUpperCase().replace(/\s.*$/, '')));
    const idx = Math.min(LETTERS.length - 1, Math.max(0, letterIndex(h, w) + shift));
    size = nearest(available, idx, (o) => LETTERS.indexOf(o.trim().toUpperCase().replace(/\s.*$/, '')));
    const sIdx = LETTERS.indexOf(size.trim().toUpperCase().replace(/\s.*$/, ''));
    const next = available.find((o) => LETTERS.indexOf(o.trim().toUpperCase().replace(/\s.*$/, '')) === sIdx + 1);
    alternative = next ?? null;
    reason = `Với ${h} cm, ${w} kg, size ${size} cho dáng mặc ${fit === 'om' ? 'ôm gọn' : fit === 'rong' ? 'rộng thoải mái' : 'vừa người'}.${alternative ? ` Thích mặc rộng hơn thì lấy ${alternative}.` : ''}`;
  } else if (kind === 'waist') {
    const target = waistInch(h, w) + shift;
    size = nearest(options, target, Number.parseFloat);
    const up = options.find((o) => Number.parseFloat(o) === Number.parseFloat(size) + 1);
    alternative = up ?? null;
    reason = `Ước vòng eo khoảng ${target} inch theo ${h} cm, ${w} kg nên chọn size ${size}.${alternative ? ` Giữa hai size thì lấy ${alternative} cho thoải mái.` : ''}`;
  } else {
    const foot = input.footLengthCm ?? h * 0.152;
    if (!input.footLengthCm) confidence = 'thấp';
    const target = shoeSize(foot) + (shift > 0 ? 0.5 : 0);
    size = nearest(options, target, Number.parseFloat);
    const up = options.find((o) => Number.parseFloat(o) > Number.parseFloat(size));
    alternative = up ?? null;
    reason = input.footLengthCm
      ? `Bàn chân dài ${input.footLengthCm} cm tương ứng size ${size}.${alternative ? ` Chân bè hoặc mang tất dày thì tăng lên ${alternative}.` : ''}`
      : `Ước theo chiều cao ${h} cm nên chỉ mang tính tham khảo. Đo chiều dài bàn chân (gót tới ngón dài nhất) để tư vấn chính xác hơn.`;
  }

  // Đánh giá có số đo gần với khách và nhắc tới đúng size được chọn -> tăng độ tin cậy
  const sizeKey = foldVietnamese(size);
  const evidence = reviews
    .map((r) => {
      const f = foldVietnamese(r.content);
      const kg = Number(/(\d{2,3})\s?kg/.exec(f)?.[1] ?? NaN);
      const mentions = ` ${f} `.includes(` size ${sizeKey} `) || ` ${f} `.includes(` ${sizeKey} `);
      const close = Number.isFinite(kg) && Math.abs(kg - w) <= 6;
      return { r, score: (mentions ? 2 : 0) + (close ? 1 : 0) + (kg ? 0.5 : 0) };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ r }) => ({ reviewId: r.id, author: r.author, rating: r.rating, text: clip(r.content, 180) }));
  if (evidence.length && confidence !== 'thấp') confidence = 'cao';

  return { kind, size, alternative, confidence, reason, evidence };
}
