/**
 * "Khách hàng nói gì": gom đánh giá thành chủ đề (chất liệu, size, giao hàng…), đếm khen/chê, chọn trích dẫn.
 * Hàm thuần để unit test; AI (nếu có) chỉ viết lại đoạn tóm tắt từ số liệu đã đếm ở đây.
 */
import { clip, foldVietnamese, sentences } from './text.js';

export interface ReviewInput {
  id: number;
  rating: number;
  content: string;
  author: string;
  createdAt: Date;
}

export interface TopicQuote {
  reviewId: number;
  rating: number;
  author: string;
  text: string;
}

export interface TopicStat {
  key: string;
  label: string;
  positive: number;
  negative: number;
  /** Số đánh giá nhắc tới chủ đề */
  mentions: number;
  quotes: TopicQuote[];
}

export interface ReviewInsights {
  count: number;
  average: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  /** % đánh giá 4–5 sao */
  satisfied: number;
  topics: TopicStat[];
  pros: string[];
  cons: string[];
  summary: string;
}

/** Từ khóa (đã bỏ dấu) cho từng chủ đề; khớp nguyên từ. */
export const TOPICS: Array<{ key: string; label: string; keys: string[] }> = [
  // Lưu ý: bỏ dấu dễ trùng ("chật"/"chất" -> chat, "hộp"/"hợp" -> hop, "bền"/"bên" -> ben) nên dùng cụm từ cho các từ đó.
  { key: 'chat_lieu', label: 'Chất liệu', keys: ['chat lieu', 'chat vai', 'vai', 'da that', 'da bo', 'da sap', 'lua', 'cotton', 'bac', 'men', 'chat luong', 'day dan', 'mem', 'min', 'gom', 'thuy tinh'] },
  { key: 'size', label: 'Size & form', keys: ['size', 'form', 'phom', 'vua', 'rong', 'hoi chat', 'bang size', 'om', 'kg', 'chieu dai', 'co gian', 'vua khit', 'vua van'] },
  { key: 'thiet_ke', label: 'Thiết kế', keys: ['dep', 'sang', 'tinh te', 'mau', 'thiet ke', 'hoan thien', 'khac ten', 'cham khac', 'hoa tiet', 'duong may', 'duong khau', 'chi sap'] },
  { key: 'giao_hang', label: 'Giao hàng', keys: ['giao hang', 'giao nhanh', 'giao cham', 'van chuyen', 'ship', 'nhan hang'] },
  { key: 'dong_goi', label: 'Đóng gói', keys: ['dong goi', 'hop qua', 'hop go', 'hop dung', 'hop son', 'hop nhung', 'hop cung', 'goi qua', 'chong soc', 'tui vai', 'nguyen ven'] },
  { key: 'shop', label: 'Shop & tư vấn', keys: ['tu van', 'rep', 'ho tro', 'phan hoi', 'nhiet tinh', 'doi tra', 'doi size', 'gui bu'] },
  { key: 'gia', label: 'Giá cả', keys: ['gia', 'dang tien', 'dang dong tien', 'hoi cao', 're'] },
  { key: 'mui_huong', label: 'Mùi hương', keys: ['mui', 'thom', 'luu huong', 'mui huong', 'huong thom', 'tang huong', 'toa huong'] },
  { key: 'do_ben', label: 'Độ bền', keys: ['phai mau', 'khong phai', 'xu', 'bung chi', 'do ben', 'rat ben', 'ben chac', 'tray', 'xin', 'co lai', 'bi co', 'bi gian', 'khong bai', 'nut', 'bi me'] },
  { key: 'tien_dung', label: 'Dễ dùng, thoải mái', keys: ['thoai mai', 'em chan', 'di em', 'em tay', 'em ai', 'de chiu', 'mac mat', 'nhe nhang', 'nhe tay', 'de dung', 'de phoi', 'tham nhanh'] },
];

/** Dấu hiệu câu chê dù đánh giá cao ("đẹp nhưng hơi chật"). Các phủ định "không bị …" được bỏ trước khi xét. */
const NEGATIVE_CUES = ['hoi', 'nhung', 'bi', 'cham', 'lech', 'xu', 'bung', 'mop', 'nut', 'rit', 'kho', 'tiec', 'that vong', 'chua', 'nong', 'tray', 'it'];
const NEGATED = /\bkhong (bi|phai|xu|bung|nhan|rit|bet|can|dau|cham|lech)\b( \w+)?/g;

function hasWord(folded: string, key: string): boolean {
  return ` ${folded} `.includes(` ${key} `);
}

export function analyzeReviews(reviews: ReviewInput[]): ReviewInsights {
  const count = reviews.length;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<1 | 2 | 3 | 4 | 5, number>;
  for (const r of reviews) {
    const k = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[k]++;
  }
  const average = count ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
  const satisfied = count ? Math.round(((distribution[4] + distribution[5]) / count) * 100) : 0;

  const stats = new Map<string, TopicStat>(
    TOPICS.map((t) => [t.key, { key: t.key, label: t.label, positive: 0, negative: 0, mentions: 0, quotes: [] }]),
  );
  // Mới nhất trước để trích dẫn gần đây
  const ordered = [...reviews].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  for (const r of ordered) {
    const seen = new Set<string>();
    for (const sentence of sentences(r.content)) {
      // "Đẹp nhưng hơi chật": vế trước là khen, vế sau "nhưng/tuy nhiên/chỉ là" là góp ý
      const clauses = foldVietnamese(sentence).split(/\b(?:nhung|tuy nhien|chi la|chi co dieu|co dieu)\b/);
      clauses.forEach((clause, ci) => {
        const cueText = clause.replace(NEGATED, ' ');
        const hasCue = NEGATIVE_CUES.some((c) => hasWord(cueText, c));
        const negative = r.rating <= 2 || (ci > 0 ? hasCue || r.rating <= 3 : hasCue && r.rating <= 3);
        for (const t of TOPICS) {
          if (!t.keys.some((k) => hasWord(clause, k))) continue;
          const s = stats.get(t.key)!;
          if (!seen.has(t.key)) {
            s.mentions++;
            seen.add(t.key);
          }
          if (negative) s.negative++;
          else if (r.rating >= 4) s.positive++;
          // Tối đa 3 trích dẫn mỗi chủ đề, ưu tiên có cả khen lẫn chê
          if (s.quotes.some((q) => q.reviewId === r.id)) continue;
          const wantNeg = negative && !s.quotes.some((q) => q.rating <= 3);
          if (s.quotes.length < 3 || wantNeg) {
            if (s.quotes.length >= 3) s.quotes.pop();
            s.quotes.push({ reviewId: r.id, rating: r.rating, author: r.author, text: clip(sentence) });
          }
        }
      });
    }
  }

  const topics = [...stats.values()]
    .filter((s) => s.mentions > 0)
    .sort((a, b) => b.mentions - a.mentions);
  const pros = topics
    .filter((t) => t.positive > 0 && t.positive > t.negative)
    .sort((a, b) => b.positive - a.positive)
    .slice(0, 4)
    .map((t) => t.label);
  // Chủ đề đã nằm trong "được khen" chỉ vào "cần lưu ý" khi bị chê nhiều hơn khen
  const cons = topics
    .filter((t) => t.negative > 0 && (!pros.includes(t.label) || t.negative > t.positive))
    .sort((a, b) => b.negative - a.negative)
    .slice(0, 3)
    .map((t) => t.label);

  return { count, average, distribution, satisfied, topics, pros, cons, summary: ruleSummary(count, satisfied, pros, cons) };
}

/** Tóm tắt dự phòng khi không có AI: dựng câu từ số liệu thật. */
export function ruleSummary(count: number, satisfied: number, pros: string[], cons: string[]): string {
  if (!count) return 'Sản phẩm chưa có đánh giá nào.';
  const lower = (xs: string[]) => xs.map((x) => x.toLowerCase()).join(', ');
  const parts = [`${satisfied}% trong ${count} người mua hài lòng (4–5 sao).`];
  if (pros.length) parts.push(`Được khen nhiều nhất về ${lower(pros.slice(0, 3))}.`);
  if (cons.length) parts.push(`Một số góp ý về ${lower(cons.slice(0, 2))}.`);
  return parts.join(' ');
}

/** Câu hỏi gợi ý theo loại hàng (dựa vào tên + danh mục). */
export function suggestedQuestions(name: string, categories: string[]): string[] {
  const f = foldVietnamese(`${name} ${categories.join(' ')}`);
  const has = (...k: string[]) => k.some((x) => f.includes(x));
  if (has('giay', 'boots', 'oxford', 'loafer', 'derby'))
    return ['Giày có đi êm ngay không?', 'Chân 26 cm nên lấy size nào?', 'Da có dễ trầy không?'];
  if (has('ao', 'dam', 'vay', 'quan', 'so mi', 'polo', 'kimono', 'pijama'))
    return ['Cao 1m60, 52 kg mặc size nào?', 'Vải có nhăn, có co sau khi giặt không?', 'Có giặt máy được không?'];
  if (has('nhan', 'vong', 'day chuyen', 'khuyen', 'lac', 'kieng', 'tram', 'ghim'))
    return ['Có phải bạc 925 không, đeo có bị xỉn?', 'Đo size nhẫn thế nào?', 'Có hộp quà không?'];
  if (has('dong ho')) return ['Máy chạy có chuẩn không?', 'Dây có êm tay không?', 'Bảo hành bao lâu?'];
  if (has('kinh')) return ['Tròng có phân cực không?', 'Đeo lâu có đau sống mũi không?', 'Có kèm hộp không?'];
  if (has('tra', 'nuoc hoa', 'nen', 'tinh dau'))
    return ['Mùi có lưu lâu không?', 'Có hợp làm quà biếu không?', 'Hạn sử dụng bao lâu?'];
  if (has('serum', 'kem', 'toner', 'mat na', 'duong'))
    return ['Da nhạy cảm dùng được không?', 'Bao lâu thì thấy hiệu quả?', 'Có bết dính không?'];
  if (has('gom', 'binh', 'lo', 'den', 'tham', 'tach', 'am'))
    return ['Đóng gói có chống vỡ không?', 'Kích thước thực tế thế nào?', 'Màu men có giống ảnh không?'];
  if (has('vi', 'tui', 'balo', 'cap', 'that lung', 'bao da'))
    return ['Da thật hay da tổng hợp?', 'Có khắc tên được không?', 'Đựng vừa laptop/điện thoại không?'];
  return ['Sản phẩm có đúng như mô tả không?', 'Chất lượng có tốt không?', 'Giao hàng mất bao lâu?'];
}
