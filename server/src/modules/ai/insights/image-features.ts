/**
 * Đặc trưng ảnh cho "tìm bằng ảnh" khi không có mô hình vision: lược đồ màu (bỏ bớt nền trắng/xám)
 * và mã băm cấu trúc dHash 64 bit. So khớp bằng giao lược đồ + khoảng cách Hamming.
 */
import sharp from 'sharp';

export interface ImageFeature {
  /** Lược đồ màu 4x4x4 = 64 ô, tổng = 1 */
  hist: Float32Array;
  /** dHash 8x8 */
  hash: bigint;
}

const BINS = 4;

export async function extractFeature(input: Buffer | string): Promise<ImageFeature> {
  const img = sharp(input, { failOn: 'none' }).rotate();
  // Cắt viền 10% mỗi bên để bớt nền, thu nhỏ 48x48 cho lược đồ màu
  const meta = await img.metadata();
  const w = meta.width ?? 48;
  const h = meta.height ?? 48;
  const crop = {
    left: Math.floor(w * 0.1),
    top: Math.floor(h * 0.1),
    width: Math.max(1, Math.floor(w * 0.8)),
    height: Math.max(1, Math.floor(h * 0.8)),
  };
  const { data } = await sharp(input, { failOn: 'none' })
    .rotate()
    .extract(crop)
    .resize(48, 48, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const hist = new Float32Array(BINS ** 3);
  let total = 0;
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    // Nền sáng, ít màu (trắng/xám nhạt) chỉ tính 1/5
    const weight = max > 225 && max - min < 18 ? 0.2 : 1;
    const idx = Math.floor((r * BINS) / 256) * BINS * BINS + Math.floor((g * BINS) / 256) * BINS + Math.floor((b * BINS) / 256);
    hist[idx] += weight;
    total += weight;
  }
  for (let i = 0; i < hist.length; i++) hist[i] /= total || 1;

  const gray = await sharp(input, { failOn: 'none' })
    .rotate()
    .greyscale()
    .resize(9, 8, { fit: 'fill' })
    .raw()
    .toBuffer();
  let hash = 0n;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      hash <<= 1n;
      if (gray[y * 9 + x] > gray[y * 9 + x + 1]) hash |= 1n;
    }
  return { hist, hash };
}

function hamming(a: bigint, b: bigint): number {
  let x = a ^ b;
  let n = 0;
  while (x) {
    n += Number(x & 1n);
    x >>= 1n;
  }
  return n;
}

/** Độ giống 0..1: 65% màu sắc, 35% bố cục. */
export function similarity(a: ImageFeature, b: ImageFeature): number {
  let inter = 0;
  for (let i = 0; i < a.hist.length; i++) inter += Math.min(a.hist[i], b.hist[i]);
  return 0.65 * inter + 0.35 * (1 - hamming(a.hash, b.hash) / 64);
}
