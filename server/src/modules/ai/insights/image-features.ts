/**
 * Đặc trưng ảnh cho "tìm bằng ảnh" khi không có mô hình vision.
 *
 * Ảnh sản phẩm thường là một món đồ trên nền trơn, nên trước hết tách món đồ khỏi nền (so với màu viền ảnh),
 * rồi lấy:
 *  - silhouette 16x16 của món đồ (hình dáng: áo chữ T, quần hai ống, nhẫn tròn…),
 *  - lược đồ màu 4x4x4 CHỈ trên món đồ (không tính nền),
 *  - tỷ lệ khung bao (cao/rộng) và độ phủ,
 *  - dHash 8x8 (bố cục sáng tối).
 * Độ giống = 45% hình dáng + 30% màu + 15% tỷ lệ khung + 10% dHash.
 */
import sharp from 'sharp';

export interface ImageFeature {
  /** Silhouette 16x16 (0..1), đã chuẩn hóa độ dài để so cosine */
  shape: Float32Array;
  /** Lược đồ màu 4x4x4 = 64 ô của món đồ, tổng = 1 */
  hist: Float32Array;
  /** log(cao/rộng) của khung bao món đồ */
  aspect: number;
  /** Tỷ lệ điểm ảnh món đồ trong khung bao */
  fill: number;
  /** dHash 8x8 */
  hash: bigint;
}

const SIZE = 64;
const GRID = 16;
const BINS = 4;

export async function extractFeature(input: Buffer | string): Promise<ImageFeature> {
  const { data } = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize(SIZE, SIZE, { fit: 'contain', background: { r: 255, g: 255, b: 255 } })
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Màu nền = trung vị các điểm trên viền ảnh
  const border: number[][] = [];
  for (let i = 0; i < SIZE; i++)
    for (const [x, y] of [[i, 0], [i, SIZE - 1], [0, i], [SIZE - 1, i]]) {
      const p = (y * SIZE + x) * 3;
      border.push([data[p], data[p + 1], data[p + 2]]);
    }
  const median = (k: number) => border.map((c) => c[k]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [median(0), median(1), median(2)];

  // Mặt nạ món đồ: khác màu nền đủ nhiều
  const mask = new Uint8Array(SIZE * SIZE);
  let minX = SIZE, minY = SIZE, maxX = -1, maxY = -1, count = 0;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const p = (y * SIZE + x) * 3;
      const d = Math.abs(data[p] - bg[0]) + Math.abs(data[p + 1] - bg[1]) + Math.abs(data[p + 2] - bg[2]);
      if (d > 48) {
        mask[y * SIZE + x] = 1;
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  // Ảnh không có nền trơn (ảnh chụp đời thường): coi cả ảnh là món đồ
  const fullFrame = count < SIZE * SIZE * 0.03 || count > SIZE * SIZE * 0.97;
  if (fullFrame) {
    mask.fill(1);
    minX = 0; minY = 0; maxX = SIZE - 1; maxY = SIZE - 1;
    count = SIZE * SIZE;
  }
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;

  // Silhouette 16x16 trong khung bao (bất biến vị trí, co giãn)
  const shape = new Float32Array(GRID * GRID);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++)
      if (mask[y * SIZE + x]) {
        const gx = Math.min(GRID - 1, Math.floor(((x - minX) * GRID) / bw));
        const gy = Math.min(GRID - 1, Math.floor(((y - minY) * GRID) / bh));
        shape[gy * GRID + gx] += 1;
      }
  const cell = (bw / GRID) * (bh / GRID) || 1;
  let norm = 0;
  for (let i = 0; i < shape.length; i++) {
    shape[i] = Math.min(1, shape[i] / cell);
    norm += shape[i] * shape[i];
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < shape.length; i++) shape[i] /= norm;

  // Màu của món đồ
  const hist = new Float32Array(BINS ** 3);
  let total = 0;
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!mask[i]) continue;
    const p = i * 3;
    const idx =
      Math.floor((data[p] * BINS) / 256) * BINS * BINS + Math.floor((data[p + 1] * BINS) / 256) * BINS + Math.floor((data[p + 2] * BINS) / 256);
    hist[idx]++;
    total++;
  }
  for (let i = 0; i < hist.length; i++) hist[i] /= total || 1;

  // dHash trên ảnh xám
  const gray = await sharp(input, { failOn: 'none' }).rotate().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let hash = 0n;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      hash <<= 1n;
      if (gray[y * 9 + x] > gray[y * 9 + x + 1]) hash |= 1n;
    }

  return { shape, hist, aspect: Math.log(bh / bw), fill: count / (bw * bh), hash };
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

/** Độ giống 0..1 giữa hai ảnh. */
export function similarity(a: ImageFeature, b: ImageFeature): number {
  let shape = 0;
  for (let i = 0; i < a.shape.length; i++) shape += a.shape[i] * b.shape[i];
  let color = 0;
  for (let i = 0; i < a.hist.length; i++) color += Math.min(a.hist[i], b.hist[i]);
  const aspect = Math.exp(-Math.abs(a.aspect - b.aspect) * 1.5) * (1 - Math.min(1, Math.abs(a.fill - b.fill)));
  const layout = 1 - hamming(a.hash, b.hash) / 64;
  return 0.45 * shape + 0.3 * color + 0.15 * aspect + 0.1 * layout;
}
