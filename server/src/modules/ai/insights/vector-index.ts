/**
 * Chỉ mục vector TF-IDF trong bộ nhớ cho tìm kiếm theo ngữ nghĩa: mỗi sản phẩm là một vector thưa
 * (từ đơn + cụm 2 từ, đã bỏ dấu), so bằng cosine. Không cần extension pgvector; ~200–5.000 sản phẩm
 * dựng lại trong vài chục ms. Hàm thuần để unit test.
 */
import { terms } from './text.js';

export interface IndexDoc {
  id: number;
  /** Các trường có trọng số khác nhau: tên quan trọng hơn mô tả */
  fields: Array<{ text: string; weight: number }>;
}

type Vec = Map<string, number>;

const norm = (v: Vec) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));

export class VectorIndex {
  private idf = new Map<string, number>();
  private vectors = new Map<number, Vec>();
  private norms = new Map<number, number>();

  get size() {
    return this.vectors.size;
  }

  build(docs: IndexDoc[]) {
    const tfs = new Map<number, Vec>();
    const df = new Map<string, number>();
    for (const d of docs) {
      const tf: Vec = new Map();
      for (const f of d.fields)
        for (const t of terms(f.text)) tf.set(t, (tf.get(t) ?? 0) + f.weight);
      tfs.set(d.id, tf);
      for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    }
    const n = docs.length || 1;
    this.idf = new Map([...df].map(([t, c]) => [t, Math.log(1 + n / c)]));
    this.vectors.clear();
    this.norms.clear();
    for (const [id, tf] of tfs) {
      const v: Vec = new Map();
      for (const [t, c] of tf) v.set(t, (1 + Math.log(c)) * (this.idf.get(t) ?? 0));
      this.vectors.set(id, v);
      this.norms.set(id, norm(v) || 1);
    }
  }

  /** Vector truy vấn; `boost` thêm từ mở rộng (nhu cầu -> loại hàng) với trọng số nhỏ hơn. */
  private queryVector(query: string, boost: string[] = []): Vec {
    const v: Vec = new Map();
    const add = (text: string, w: number) => {
      for (const t of terms(text)) {
        const idf = this.idf.get(t);
        if (idf) v.set(t, (v.get(t) ?? 0) + w * idf);
      }
    };
    add(query, 1);
    for (const b of boost) add(b, 0.6);
    return v;
  }

  search(query: string, opts: { boost?: string[]; limit?: number; exclude?: Set<number> } = {}) {
    const q = this.queryVector(query, opts.boost);
    const qn = norm(q);
    if (!qn) return [];
    const out: Array<{ id: number; score: number }> = [];
    for (const [id, v] of this.vectors) {
      if (opts.exclude?.has(id)) continue;
      let dot = 0;
      for (const [t, w] of q) dot += w * (v.get(t) ?? 0);
      if (dot > 0) out.push({ id, score: dot / (qn * (this.norms.get(id) ?? 1)) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 12);
  }

  /** Sản phẩm gần nghĩa với một sản phẩm khác (dùng cho gợi ý). */
  similarTo(id: number, limit = 8) {
    const v = this.vectors.get(id);
    if (!v) return [];
    const n = this.norms.get(id) ?? 1;
    const out: Array<{ id: number; score: number }> = [];
    for (const [other, w] of this.vectors) {
      if (other === id) continue;
      let dot = 0;
      for (const [t, x] of v) dot += x * (w.get(t) ?? 0);
      if (dot > 0) out.push({ id: other, score: dot / (n * (this.norms.get(other) ?? 1)) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}
