import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { soldByProduct } from '../../../common/utils/sold-count.js';
import { LlmClient } from '../core/llm.client.js';
import { needKeywords } from '../core/shopping-needs.js';
import { analyzeReviews, suggestedQuestions, type ReviewInsights } from './review-insights.core.js';
import { adviseSize, type SizeAdviceInput } from './size-advice.core.js';
import { VectorIndex } from './vector-index.js';
import { extractFeature, similarity, type ImageFeature } from './image-features.js';
import { clip, sentences, vnd, words } from './text.js';

const PUBLIC = { deletedAt: null, isPublic: true, moderationStatus: 'APPROVED' } as const;
const INDEX_TTL = 10 * 60_000;
const INSIGHT_TTL = 60 * 60_000;

export interface Chunk {
  source: 'Mô tả' | 'Thông tin' | 'Phân loại' | 'Đánh giá';
  text: string;
  review?: { id: number; author: string; rating: number };
}

/** Lấy JSON đầu tiên trong câu trả lời của AI. */
function parseJson<T>(text: string): T | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}

/**
 * Tính năng AI cho người mua trên trang sản phẩm và khi duyệt hàng:
 * tóm tắt đánh giá, hỏi đáp về sản phẩm, so sánh, tư vấn size, gợi ý cá nhân hóa, tìm kiếm ngữ nghĩa, tìm bằng ảnh.
 * Mọi tính năng đều chạy được khi không có API key AI (luật + thống kê); có AI thì câu chữ tự nhiên hơn.
 */
@Injectable()
export class ProductAiService {
  private readonly logger = new Logger(ProductAiService.name);
  private readonly index = new VectorIndex();
  private indexAt = 0;
  private indexing: Promise<void> | null = null;
  private readonly insightCache = new Map<number, { key: string; at: number; value: ReviewInsights & { usedAi: boolean; suggestedQuestions: string[] } }>();
  private readonly imageFeatures = new Map<number, { src: string; feature: ImageFeature; categoryIds: number[] }>();
  private imageIndexing: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
  ) {}

  // ─── Khách hàng nói gì ──────────────────────────────────────────────

  async reviewInsights(productId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true, name: true, categoryIds: true },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    const reviews = await this.prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: { id: true, rating: true, content: true, createdAt: true, user: { select: { name: true } } },
    });
    const key = `${reviews.length}:${reviews[0]?.id ?? 0}`;
    const cached = this.insightCache.get(productId);
    if (cached && cached.key === key && Date.now() - cached.at < INSIGHT_TTL) return cached.value;

    const insights = analyzeReviews(
      reviews.map((r) => ({ id: r.id, rating: r.rating, content: r.content, createdAt: r.createdAt, author: r.user.name })),
    );
    const categories = await this.categoryNames(product.categoryIds);
    let usedAi = false;
    if (insights.count >= 3) {
      const sample = reviews
        .slice(0, 40)
        .map((r) => `${r.rating}★ ${clip(r.content, 220)}`)
        .join('\n');
      const res = await this.llm.complete(
        [
          'Bạn tóm tắt đánh giá sản phẩm cho người mua trên sàn thương mại điện tử Việt Nam.',
          'Viết 2–3 câu tiếng Việt khách quan, nêu điều được khen nhiều nhất và điều bị góp ý (nếu có).',
          'Chỉ dùng thông tin trong dữ liệu. Không chào hỏi, không emoji, không markdown, không bịa con số.',
        ].join('\n'),
        JSON.stringify({
          sanPham: product.name,
          soDanhGia: insights.count,
          diemTrungBinh: Number(insights.average.toFixed(1)),
          phanTramHaiLong: insights.satisfied,
          chuDe: insights.topics.map((t) => ({ chuDe: t.label, khen: t.positive, che: t.negative })),
          danhGiaGanDay: sample,
        }),
      );
      const text = res.text.trim().replace(/\*\*/g, '');
      if (text) {
        insights.summary = clip(text, 600);
        usedAi = true;
      }
    }
    const value = { ...insights, usedAi, suggestedQuestions: suggestedQuestions(product.name, categories) };
    this.insightCache.set(productId, { key, at: Date.now(), value });
    return value;
  }

  // ─── Hỏi AI về sản phẩm này ─────────────────────────────────────────

  async ask(productId: number, question: string) {
    const q = question.trim();
    const product = await this.prisma.product.findFirst({
      where: { id: productId, ...PUBLIC },
      select: {
        id: true,
        name: true,
        description: true,
        attributes: true,
        categoryIds: true,
        brand: { select: { name: true } },
        seller: { select: { id: true, shop: { select: { name: true } } } },
        skus: { where: { deletedAt: null }, select: { value: true, price: true, stock: true } },
      },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    const reviews = await this.prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { id: true, rating: true, content: true, user: { select: { name: true } } },
    });

    const labels = await this.attributeLabels(product.categoryIds);
    const chunks: Chunk[] = [
      ...sentences(product.description).map((text) => ({ source: 'Mô tả' as const, text })),
      ...Object.entries((product.attributes ?? {}) as Record<string, unknown>).map(([k, v]) => ({
        source: 'Thông tin' as const,
        text: `${labels.get(k) ?? k}: ${v === true ? 'Có' : v === false ? 'Không' : String(v)}`,
      })),
      ...(product.brand ? [{ source: 'Thông tin' as const, text: `Thương hiệu: ${product.brand.name}` }] : []),
      ...product.skus.map((s) => ({
        source: 'Phân loại' as const,
        text: `${s.value}: giá ${vnd(s.price)}, ${s.stock > 0 ? `còn ${s.stock} sản phẩm` : 'hết hàng'}`,
      })),
      ...reviews.flatMap((r) =>
        sentences(r.content).map((text) => ({
          source: 'Đánh giá' as const,
          text,
          review: { id: r.id, author: r.user.name, rating: r.rating },
        })),
      ),
    ];

    const ranked = rankChunks(q, chunks);
    const info = ranked.filter((c) => c.chunk.source !== 'Đánh giá').slice(0, 4);
    const fromReviews = ranked.filter((c) => c.chunk.source === 'Đánh giá').slice(0, 4);
    // Hỏi giá/còn hàng: luôn đưa bảng phân loại vào ngữ cảnh
    const askStock = /gia|con hang|het hang|bao nhieu tien|ton kho|phan loai|mau nao|size nao/.test(words(q).join(' '));
    const context = [
      ...info.map((c) => c.chunk),
      ...(askStock ? chunks.filter((c) => c.source === 'Phân loại').slice(0, 8) : []),
      ...fromReviews.map((c) => c.chunk),
    ];
    const uniq = [...new Map(context.map((c) => [c.text, c])).values()];

    const numbered = uniq.map((c, i) => `[${i + 1}] (${c.source}${c.review ? `, ${c.review.rating}★` : ''}) ${c.text}`);
    const res = numbered.length
      ? await this.llm.complete(
          [
            `Bạn là trợ lý của sàn Vendaria, trả lời câu hỏi của người mua về sản phẩm "${product.name}".`,
            'CHỈ dựa vào ngữ cảnh đánh số bên dưới. Trả lời tiếng Việt, tối đa 3 câu, thẳng vào câu hỏi, không chào hỏi, không markdown.',
            'Nếu ngữ cảnh không đủ để trả lời thì nói rõ là chưa có thông tin và gợi ý nhắn shop. Không bịa thông số, giá hay chính sách.',
            'Trả về JSON: {"answer": "...", "cite": [số thứ tự ngữ cảnh đã dùng]}',
          ].join('\n'),
          `Câu hỏi: ${q}\n\nNgữ cảnh:\n${numbered.join('\n')}`,
        )
      : { text: '', model: '' };
    const parsed = parseJson<{ answer?: unknown; cite?: unknown }>(res.text);
    const aiAnswer = typeof parsed?.answer === 'string' ? parsed.answer.trim() : '';

    const toCitation = (c: Chunk) => ({ reviewId: c.review!.id, author: c.review!.author, rating: c.review!.rating, text: clip(c.text, 200) });
    if (aiAnswer) {
      const cited = Array.isArray(parsed?.cite)
        ? parsed.cite.map((n) => uniq[Number(n) - 1]).filter((c): c is Chunk => !!c?.review)
        : [];
      return {
        answer: clip(aiAnswer, 700),
        citations: (cited.length ? cited : fromReviews.map((r) => r.chunk)).slice(0, 2).map(toCitation),
        usedAi: true,
      };
    }

    // Không có AI: ghép câu trả lời từ đoạn khớp nhất
    const parts: string[] = [];
    if (askStock) {
      const inStock = product.skus.filter((s) => s.stock > 0);
      const prices = product.skus.map((s) => s.price);
      parts.push(
        inStock.length
          ? `Giá từ ${vnd(Math.min(...prices))}${Math.max(...prices) > Math.min(...prices) ? ` đến ${vnd(Math.max(...prices))}` : ''}; còn hàng ${inStock.length}/${product.skus.length} phân loại.`
          : 'Sản phẩm hiện đã hết hàng ở tất cả phân loại.',
      );
    }
    if (info[0] && info[0].score > 0) parts.push(`Theo thông tin của shop: ${clip(info[0].chunk.text, 220)}`);
    if (fromReviews[0]) parts.push(`Người mua nhận xét: “${clip(fromReviews[0].chunk.text, 200)}”`);
    if (!parts.length)
      parts.push('Mô tả và đánh giá hiện chưa nhắc tới điều này. Bạn có thể nhắn shop để được trả lời chính xác.');
    return { answer: parts.join(' '), citations: fromReviews.slice(0, 2).map((r) => toCitation(r.chunk)), usedAi: false };
  }

  // ─── So sánh sản phẩm ───────────────────────────────────────────────

  async compare(ids: number[]) {
    const unique = [...new Set(ids)].slice(0, 3);
    if (unique.length < 2) throw new BadRequestException('Chọn ít nhất 2 sản phẩm để so sánh');
    const rows = await this.prisma.product.findMany({
      where: { id: { in: unique }, ...PUBLIC },
      select: {
        id: true,
        name: true,
        attributes: true,
        categoryIds: true,
        variants: true,
        brand: { select: { name: true } },
        seller: { select: { id: true, name: true, shop: { select: { name: true } } } },
        skus: { where: { deletedAt: null }, select: { price: true, stock: true, image: true }, orderBy: { id: 'asc' } },
      },
    });
    if (rows.length < 2) throw new NotFoundException('Không đủ sản phẩm để so sánh');
    const products = unique.map((id) => rows.find((r) => r.id === id)).filter((r): r is (typeof rows)[number] => !!r);
    const [stats, sold, reviews] = await Promise.all([
      this.prisma.review.groupBy({ by: ['productId'], where: { productId: { in: unique } }, _avg: { rating: true }, _count: { _all: true } }),
      soldByProduct(this.prisma, unique),
      this.prisma.review.findMany({
        where: { productId: { in: unique } },
        select: { id: true, productId: true, rating: true, content: true, createdAt: true, user: { select: { name: true } } },
      }),
    ]);
    const allCats = [...new Set(products.flatMap((p) => p.categoryIds))];
    const [catNames, labels] = await Promise.all([this.categoryNameMap(allCats), this.attributeLabels(allCats)]);

    const cards = products.map((p) => {
      const prices = p.skus.map((s) => s.price);
      const st = stats.find((s) => s.productId === p.id);
      const ins = analyzeReviews(
        reviews
          .filter((r) => r.productId === p.id)
          .map((r) => ({ id: r.id, rating: r.rating, content: r.content, createdAt: r.createdAt, author: r.user.name })),
      );
      return {
        id: p.id,
        name: p.name,
        image: p.skus.find((s) => s.image)?.image ?? null,
        minPrice: prices.length ? Math.min(...prices) : 0,
        maxPrice: prices.length ? Math.max(...prices) : 0,
        inStock: p.skus.some((s) => s.stock > 0),
        rating: Number((st?._avg.rating ?? 0).toFixed(1)),
        reviewCount: st?._count._all ?? 0,
        sold: sold.get(p.id) ?? 0,
        shop: p.seller.shop?.name ?? p.seller.name,
        shopId: p.seller.id,
        brand: p.brand?.name ?? null,
        categories: p.categoryIds.map((c) => catNames.get(c)).filter((x): x is string => !!x),
        variants: ((p.variants ?? []) as Array<{ name: string; options: Array<{ value: string }> }>).map(
          (v) => `${v.name}: ${v.options.map((o) => o.value).slice(0, 6).join(', ')}${v.options.length > 6 ? '…' : ''}`,
        ),
        attributes: (p.attributes ?? {}) as Record<string, unknown>,
        pros: ins.pros.slice(0, 3),
        cons: ins.cons.slice(0, 2),
        satisfied: ins.satisfied,
      };
    });

    const best = (score: (c: (typeof cards)[number]) => number) =>
      cards.reduce((a, b) => (score(b) > score(a) ? b : a));
    const cheapest = best((c) => -c.minPrice);
    const topRated = best((c) => c.rating * 10 + Math.log1p(c.reviewCount));
    const bestValue = best((c) => (c.rating || 3) / Math.pow(c.minPrice || 1, 0.25) + Math.log1p(c.sold) * 0.02);
    const best3 = [
      { productId: topRated.id, label: 'Đánh giá tốt nhất' },
      { productId: cheapest.id, label: 'Giá tốt nhất' },
      { productId: bestValue.id, label: 'Đáng tiền nhất' },
    ];

    const attrKeys = [...new Set(cards.flatMap((c) => Object.keys(c.attributes)))];
    const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : v === true ? 'Có' : v === false ? 'Không' : String(v));
    const table = [
      { label: 'Giá', values: cards.map((c) => (c.minPrice === c.maxPrice ? vnd(c.minPrice) : `${vnd(c.minPrice)} – ${vnd(c.maxPrice)}`)), best: cheapest.id },
      { label: 'Đánh giá', values: cards.map((c) => (c.reviewCount ? `${c.rating}★ (${c.reviewCount})` : 'Chưa có')), best: topRated.id },
      { label: 'Hài lòng', values: cards.map((c) => (c.reviewCount ? `${c.satisfied}%` : '—')) },
      { label: 'Đã bán', values: cards.map((c) => String(c.sold)) },
      { label: 'Tình trạng', values: cards.map((c) => (c.inStock ? 'Còn hàng' : 'Hết hàng')) },
      { label: 'Shop', values: cards.map((c) => c.shop) },
      { label: 'Thương hiệu', values: cards.map((c) => c.brand ?? '—') },
      { label: 'Danh mục', values: cards.map((c) => c.categories.join(', ') || '—') },
      { label: 'Phân loại', values: cards.map((c) => c.variants.join(' · ') || '—') },
      ...attrKeys.map((k) => ({ label: labels.get(k) ?? k, values: cards.map((c) => show(c.attributes[k])) })),
      { label: 'Được khen', values: cards.map((c) => c.pros.join(', ') || '—') },
      { label: 'Cần lưu ý', values: cards.map((c) => c.cons.join(', ') || '—') },
    ];

    const res = await this.llm.complete(
      [
        'Bạn là trợ lý mua sắm. Dựa vào bảng so sánh, viết 2–3 câu tiếng Việt khuyên nên chọn sản phẩm nào cho nhu cầu nào.',
        'Gọi sản phẩm bằng tên ngắn gọn. Chỉ dùng số liệu trong bảng. Không chào hỏi, không emoji, không markdown.',
      ].join('\n'),
      JSON.stringify({
        sanPham: cards.map((c) => ({ ten: c.name, gia: c.minPrice, sao: c.rating, soDanhGia: c.reviewCount, haiLong: c.satisfied, daBan: c.sold, khen: c.pros, luuY: c.cons })),
      }),
    );
    const short = (n: string) => clip(n, 48);
    const verdict =
      res.text.trim().replace(/\*\*/g, '') ||
      [
        `${short(topRated.name)} được đánh giá cao nhất${topRated.reviewCount ? ` (${topRated.rating}★)` : ''}.`,
        cheapest.id !== topRated.id ? `${short(cheapest.name)} có giá tốt nhất (từ ${vnd(cheapest.minPrice)}).` : `Sản phẩm này cũng có giá tốt nhất.`,
        bestValue.id !== topRated.id && bestValue.id !== cheapest.id ? `${short(bestValue.name)} cân bằng giữa giá và chất lượng.` : '',
      ]
        .filter(Boolean)
        .join(' ');

    return { products: cards.map(({ attributes: _a, ...c }) => c), table, verdict: clip(verdict, 600), picks: best3, usedAi: !!res.text.trim() };
  }

  // ─── Tư vấn size ────────────────────────────────────────────────────

  async sizeAdvice(productId: number, input: SizeAdviceInput & { variantId?: number }) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { variants: true },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');
    const variants = (product.variants ?? []) as Array<{ id: number; name: string; options: Array<{ id: number; value: string }> }>;
    const variant =
      variants.find((v) => v.id === input.variantId) ??
      variants.find((v) => /size|cỡ|kích|vòng eo/i.test(v.name)) ??
      variants.find((v) => v.options.length >= 2);
    if (!variant) return { supported: false as const };
    const reviews = await this.prisma.review.findMany({
      where: { productId },
      take: 300,
      orderBy: { createdAt: 'desc' },
      select: { id: true, rating: true, content: true, user: { select: { name: true } } },
    });
    const advice = adviseSize(
      variant.options.map((o) => o.value),
      input,
      reviews.map((r) => ({ id: r.id, rating: r.rating, content: r.content, author: r.user.name })),
    );
    if (!advice) return { supported: false as const };
    const option = variant.options.find((o) => o.value === advice.size);
    return { supported: true as const, variantId: variant.id, optionId: option?.id ?? null, ...advice };
  }

  // ─── Gợi ý cho bạn ──────────────────────────────────────────────────

  async recommendations(userId: number | null, recentIds: number[], limit = 12) {
    await this.ensureIndex();
    const signals = new Map<number, { weight: number; why: string }>();
    const add = (id: number, weight: number, why: string) => {
      const cur = signals.get(id);
      if (!cur || cur.weight < weight) signals.set(id, { weight, why });
    };
    recentIds.slice(0, 10).forEach((id, i) => add(id, 3 - i * 0.2, 'xem'));
    const purchased = new Set<number>();
    if (userId) {
      const [user, items] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId }, select: { wishlistProductIds: true } }),
        this.prisma.orderItem.findMany({
          where: { order: { userId, status: { not: 'CANCELLED' } } },
          orderBy: { id: 'desc' },
          take: 30,
          select: { sku: { select: { productId: true } } },
        }),
      ]);
      user?.wishlistProductIds.slice(0, 10).forEach((id) => add(id, 2.2, 'thích'));
      items.forEach((it, i) => {
        purchased.add(it.sku.productId);
        add(it.sku.productId, 2 - Math.min(i, 10) * 0.1, 'mua');
      });
    }

    const score = new Map<number, { s: number; from: number }>();
    for (const [id, sig] of signals)
      for (const sim of this.index.similarTo(id, 25)) {
        if (signals.has(sim.id) || purchased.has(sim.id)) continue;
        const cur = score.get(sim.id) ?? { s: 0, from: id };
        const gain = sig.weight * sim.score;
        if (gain > (score.get(sim.id)?.s ?? 0) / 2) cur.from = id;
        cur.s += gain;
        score.set(sim.id, cur);
      }

    const personalized = score.size > 0;
    let candidateIds = [...score.entries()].sort((a, b) => b[1].s - a[1].s).slice(0, 60).map(([id]) => id);
    if (!personalized) {
      const popular = await this.prisma.review.groupBy({
        by: ['productId'],
        _avg: { rating: true },
        _count: { _all: true },
        orderBy: { _count: { productId: 'desc' } },
        take: 60,
      });
      candidateIds = popular.map((p) => p.productId);
    }
    const products = await this.prisma.product.findMany({
      where: { id: { in: [...candidateIds, ...signals.keys()] }, ...PUBLIC },
      select: { id: true, name: true, categoryIds: true },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const perCat = new Map<number, number>();
    const items: Array<{ id: number; reason: string }> = [];
    for (const id of candidateIds) {
      const p = byId.get(id);
      if (!p) continue;
      const cat = p.categoryIds[0] ?? 0;
      if ((perCat.get(cat) ?? 0) >= 3) continue;
      perCat.set(cat, (perCat.get(cat) ?? 0) + 1);
      let reason = 'Được nhiều người mua yêu thích';
      if (personalized) {
        const from = score.get(id)!.from;
        const src = byId.get(from);
        const verb = ({ xem: 'Vì bạn đã xem', thích: 'Vì bạn yêu thích', mua: 'Vì bạn đã mua' } as Record<string, string>)[signals.get(from)?.why ?? 'xem'];
        reason = src ? `${verb} ${clip(src.name, 40)}` : 'Hợp với sở thích của bạn';
      }
      items.push({ id, reason });
      if (items.length >= limit) break;
    }
    return { items, personalized };
  }

  // ─── Tìm kiếm theo ngữ nghĩa ────────────────────────────────────────

  async semanticSearch(query: string, limit = 12) {
    await this.ensureIndex();
    const hits = this.index.search(query, { boost: needKeywords(query), limit }).filter((h) => h.score >= 0.06);
    return { items: hits.map((h) => ({ id: h.id, score: Number(h.score.toFixed(3)) })) };
  }

  // ─── Tìm bằng ảnh (AI vision khi CKEY_VISION_VERIFIED=true, ngược lại so khớp hình dáng + màu) ───────────────────────────────────────────────────

  async visualSearch(imageBase64: string, hint?: string, limit = 12) {
    const raw = imageBase64.replace(/^data:image\/[a-z+]+;base64,/, '');
    const buf = Buffer.from(raw, 'base64');
    if (!buf.length || buf.length > 3 * 1024 * 1024) throw new BadRequestException('Ảnh không hợp lệ hoặc lớn hơn 3MB');
    let feature: ImageFeature;
    try {
      feature = await extractFeature(buf);
    } catch {
      throw new BadRequestException('Không đọc được ảnh, hãy thử ảnh JPG/PNG khác');
    }
    await this.ensureImageIndex();
    const categories = await this.prisma.category.findMany({ select: { id: true, name: true, parentId: true } });
    const subtree = (rootId: number) => {
      const ids = new Set([rootId]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const c of categories)
          if (c.parentId != null && ids.has(c.parentId) && !ids.has(c.id)) {
            ids.add(c.id);
            grew = true;
          }
      }
      return ids;
    };

    // 1) Có AI vision: nhận diện loại hàng + chọn đúng danh mục có thật trên sàn
    const vision = await this.llm.queryLlm(
      'Bạn nhận diện sản phẩm trong ảnh để tìm hàng tương tự trên sàn thương mại điện tử Việt Nam. Chỉ trả về JSON.',
      [
        'Nhìn món đồ chính trong ảnh và trả về JSON:',
        '{"loai": "tên loại hàng ngắn, vd: áo thun dài tay", "danhMuc": "MỘT tên trong danh sách bên dưới, hoặc rỗng nếu không hợp", "mau": "màu chính", "tuKhoa": ["2-5 từ khóa tìm kiếm tiếng Việt"]}',
        `Danh sách danh mục của sàn: ${categories.map((c) => c.name).join(' | ')}`,
      ].join('\n'),
      undefined,
      `data:image/jpeg;base64,${raw}`,
    );
    const ai = parseJson<{ loai?: unknown; danhMuc?: unknown; mau?: unknown; tuKhoa?: unknown }>(vision.text);
    const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 60) : '');
    const aiCategory = categories.find((c) => c.name.toLowerCase() === str(ai?.danhMuc).toLowerCase()) ?? null;
    const aiWords = Array.isArray(ai?.tuKhoa) ? ai.tuKhoa.map(str).filter(Boolean).slice(0, 5) : [];
    const detected = [str(ai?.loai), str(ai?.mau)].filter(Boolean).join(', ') || null;

    // 2) Độ giống hình ảnh (hình dáng + màu món đồ + tỷ lệ + bố cục) với mọi sản phẩm
    const visual = [...this.imageFeatures.entries()]
      .map(([id, f]) => ({ id, img: similarity(feature, f.feature), cats: f.categoryIds }))
      .sort((a, b) => b.img - a.img);

    // 3) Không có AI: 12 ảnh giống nhất "bỏ phiếu" loại hàng (có trọng số), loại thắng rõ thì ưu tiên
    let guessed: { id: number; name: string } | null = null;
    if (!aiCategory) {
      const votes = new Map<number, number>();
      let sum = 0;
      for (const v of visual.slice(0, 12)) {
        const w = Math.pow(v.img, 4);
        sum += w;
        for (const c of new Set(v.cats)) votes.set(c, (votes.get(c) ?? 0) + w);
      }
      const [bestId, bestW] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
      const cat = categories.find((c) => c.id === bestId);
      if (cat && sum && bestW / sum >= 0.4) guessed = { id: cat.id, name: cat.name };
    }
    const target = aiCategory ? subtree(aiCategory.id) : guessed ? subtree(guessed.id) : null;

    // 4) Theo nghĩa: từ khóa AI + gợi ý người dùng gõ
    const query = [...aiWords, str(ai?.loai), hint ?? ''].filter(Boolean).join(' ');
    const semantic = new Map<number, number>();
    if (query) {
      await this.ensureIndex();
      const hits = this.index.search(query, { boost: needKeywords(query), limit: 80 });
      const top = hits[0]?.score || 1;
      hits.forEach((h) => semantic.set(h.id, h.score / top));
    }

    const inTarget = (cats: number[]) => !!target && cats.some((c) => target.has(c));
    let ranked = visual.map((v) => {
      const sem = semantic.get(v.id) ?? 0;
      let score = query ? 0.5 * sem + 0.5 * v.img : v.img;
      if (inTarget(v.cats)) score += aiCategory ? 0.35 : 0.12;
      return { id: v.id, score, sem, inCat: inTarget(v.cats) };
    });
    // AI đã nhận ra danh mục / người dùng gõ gợi ý: chỉ giữ hàng đúng loại (nếu đủ kết quả)
    const strict = ranked.filter((r) => (aiCategory ? r.inCat : true) && (hint ? r.sem > 0 : true));
    if (strict.length >= 3) ranked = strict;
    ranked = ranked.sort((a, b) => b.score - a.score).slice(0, limit);

    return {
      items: ranked.map((r) => ({ id: r.id, score: Number(r.score.toFixed(3)) })),
      detected,
      category: aiCategory?.name ?? guessed?.name ?? null,
      usedAi: !!detected || !!aiCategory,
    };
  }

  // ─── Hạ tầng ────────────────────────────────────────────────────────

  /** Dựng lại chỉ mục vector khi quá 10 phút (hoặc lần đầu). Nhiều request cùng lúc chỉ dựng một lần. */
  private async ensureIndex() {
    if (this.index.size && Date.now() - this.indexAt < INDEX_TTL) return;
    this.indexing ??= this.buildIndex().finally(() => (this.indexing = null));
    await this.indexing;
  }

  private async buildIndex() {
    const started = Date.now();
    const products = await this.prisma.product.findMany({
      where: PUBLIC,
      select: {
        id: true,
        name: true,
        description: true,
        categoryIds: true,
        attributes: true,
        brand: { select: { name: true } },
        seller: { select: { shop: { select: { name: true } } } },
        skus: { where: { deletedAt: null }, select: { value: true } },
        reviews: { take: 8, orderBy: { createdAt: 'desc' }, select: { content: true } },
      },
    });
    const cats = await this.categoryNameMap([...new Set(products.flatMap((p) => p.categoryIds))]);
    this.index.build(
      products.map((p) => ({
        id: p.id,
        fields: [
          { text: p.name, weight: 3 },
          { text: p.categoryIds.map((c) => cats.get(c) ?? '').join(' '), weight: 2 },
          { text: `${p.brand?.name ?? ''} ${p.seller.shop?.name ?? ''}`, weight: 1 },
          { text: Object.values((p.attributes ?? {}) as Record<string, unknown>).join(' '), weight: 1.5 },
          { text: p.skus.map((s) => s.value).join(' '), weight: 0.8 },
          { text: p.description, weight: 1 },
          { text: p.reviews.map((r) => r.content).join(' '), weight: 0.4 },
        ],
      })),
    );
    this.indexAt = Date.now();
    this.logger.log(`Chỉ mục ngữ nghĩa: ${this.index.size} sản phẩm (${Date.now() - started} ms)`);
  }

  /** Đặc trưng ảnh đầu tiên của mỗi sản phẩm; tính một lần, ảnh đổi thì tính lại. */
  private async ensureImageIndex() {
    this.imageIndexing ??= this.buildImageIndex().finally(() => (this.imageIndexing = null));
    await this.imageIndexing;
  }

  private async buildImageIndex() {
    const rows = await this.prisma.sKU.findMany({
      where: { deletedAt: null, image: { not: null }, product: PUBLIC },
      orderBy: { id: 'asc' },
      distinct: ['productId'],
      select: { productId: true, image: true, product: { select: { categoryIds: true } } },
    });
    // Ảnh đổi thì tính lại đặc trưng
    const todo = rows.filter((r) => this.imageFeatures.get(r.productId)?.src !== r.image);
    const started = Date.now();
    for (let i = 0; i < todo.length; i += 8)
      await Promise.all(
        todo.slice(i, i + 8).map(async (r) => {
          const input = await this.loadImage(r.image!);
          if (!input) return;
          try {
            this.imageFeatures.set(r.productId, { src: r.image!, feature: await extractFeature(input), categoryIds: r.product.categoryIds });
          } catch {
            /* ảnh hỏng: bỏ qua */
          }
        }),
      );
    if (todo.length) this.logger.log(`Chỉ mục ảnh: +${todo.length} ảnh, tổng ${this.imageFeatures.size} (${Date.now() - started} ms)`);
  }

  private async loadImage(src: string): Promise<Buffer | string | null> {
    if (/^https?:\/\//.test(src)) {
      try {
        const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
        return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
      } catch {
        return null;
      }
    }
    const rel = src.replace(/^\/+/, '');
    // Ảnh tải lên nằm ở server/uploads; ảnh demo có bản sao ở client/my-app/public
    for (const p of [join(process.cwd(), rel), join(process.cwd(), '..', 'client', 'my-app', 'public', rel)])
      if (existsSync(p)) return p;
    return null;
  }

  private async categoryNameMap(ids: number[]) {
    if (!ids.length) return new Map<number, string>();
    const rows = await this.prisma.category.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
    return new Map(rows.map((c) => [c.id, c.name]));
  }

  private async categoryNames(ids: number[]) {
    return [...(await this.categoryNameMap(ids)).values()];
  }

  /** code thuộc tính -> tên hiển thị, lấy từ định nghĩa thuộc tính của danh mục. */
  private async attributeLabels(categoryIds: number[]) {
    const map = new Map<string, string>();
    if (!categoryIds.length) return map;
    const cats = await this.prisma.category.findMany({ where: { id: { in: categoryIds } }, select: { attributes: true } });
    for (const c of cats)
      for (const a of (c.attributes ?? []) as Array<{ code?: string; name?: string; unit?: string }>)
        if (a.code && a.name) map.set(a.code, a.unit ? `${a.name} (${a.unit})` : a.name);
    return map;
  }
}

/** Xếp hạng đoạn ngữ cảnh theo độ trùng từ với câu hỏi (có trọng số IDF trong chính sản phẩm). */
export function rankChunks(question: string, chunks: Chunk[]) {
  const SYN: Record<string, string[]> = {
    giat: ['giat', 'giat may', 'nuoc', 'phai', 'co'],
    size: ['size', 'vua', 'rong', 'chat', 'form', 'kg', 'cao'],
    mac: ['mac', 'vua', 'size', 'form'],
    ben: ['ben', 'phai', 'xu', 'bung', 'tray'],
    em: ['em', 'dau', 'thoai mai', 'cung'],
    qua: ['qua', 'tang', 'hop', 'goi'],
    giao: ['giao', 'ship', 'nhan hang', 'van chuyen'],
    bac: ['bac', '925', 'xin', 'den'],
    mui: ['mui', 'thom', 'huong', 'luu'],
    da: ['da', 'nhay cam', 'kich ung', 'mun'],
  };
  const qWords = words(question);
  const expanded = new Set(qWords.flatMap((w) => [w, ...(SYN[w] ?? []).flatMap((s) => s.split(' '))]));
  const docs = chunks.map((c) => new Set(words(c.text)));
  const df = new Map<string, number>();
  docs.forEach((d) => d.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
  const n = chunks.length || 1;
  return chunks
    .map((chunk, i) => {
      let score = 0;
      for (const w of expanded)
        if (docs[i].has(w)) score += (qWords.includes(w) ? 1 : 0.5) * Math.log(1 + n / (df.get(w) ?? 1));
      if (chunk.source === 'Đánh giá' && chunk.review) score *= 0.85 + chunk.review.rating * 0.03;
      return { chunk, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}
