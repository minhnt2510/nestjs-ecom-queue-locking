import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { SearchIntentResponseDto } from './dto/ai.dto.js';
import {
  findBrandInQuery,
  mergeIntent,
  sanitizeAiIntent,
  stripFilterTerms,
} from './shopping-intent.js';
import { LlmClient } from './llm.client.js';
import { needKeywords } from './shopping-needs.js';
import { keywordTerms, wholeWordPattern } from '../../../common/utils/search-terms.js';

/** Hiểu câu tìm kiếm của người mua: tách từ khóa, khoảng giá, thương hiệu (luật + LLM). */
@Injectable()
export class SearchIntentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
  ) {}

  /**
   * Helper RAG: Trích xuất ý định tìm kiếm và khoảng giá từ tin nhắn người dùng
   */
  extractSearchIntent(message: string): {
    keywords: string[];
    minPrice?: number;
    maxPrice?: number;
    /** Câu hỏi có tên mặt hàng quen thuộc (điện thoại, áo thun…) hay không. */
    matchedKnown: boolean;
    /** Từ khóa suy ra từ nhu cầu/dịp ("đồ đi dự tiệc" → sơ mi, giày…): các loại thay thế nhau. */
    fromNeeds: boolean;
  } {
    const text = message.toLowerCase();

    let maxPrice: number | undefined = undefined;
    let minPrice: number | undefined = undefined;

    // 1. Phân tích giá: "dưới 10tr", "< 10tr", "dưới 10 triệu", "dưới 500k", v.v.
    const maxMatch = text.match(
      /(?:dưới|nhỏ hơn|<|tầm|khoảng|đổ lại)\s*(\d+(?:[.,]\d+)?)\s*(tr|triệu|k|nghìn|đ|vnd)?/i,
    );
    if (maxMatch) {
      const num = parseFloat(maxMatch[1].replace(',', '.'));
      const unit = maxMatch[2]?.toLowerCase() || '';
      if (unit.includes('tr') || unit.includes('triệu')) {
        maxPrice = num * 1_000_000;
      } else if (unit.includes('k') || unit.includes('nghìn')) {
        maxPrice = num * 1_000;
      } else if (num < 1000) {
        // Nếu user gõ "dưới 10" mà trong ngữ cảnh giá điện thoại thì hiểu là 10tr
        maxPrice = num * 1_000_000;
      } else {
        maxPrice = num;
      }
    }

    const minMatch = text.match(
      /(?:trên|lớn hơn|>|từ)\s*(\d+(?:[.,]\d+)?)\s*(tr|triệu|k|nghìn|đ|vnd)?/i,
    );
    if (minMatch) {
      const num = parseFloat(minMatch[1].replace(',', '.'));
      const unit = minMatch[2]?.toLowerCase() || '';
      if (unit.includes('tr') || unit.includes('triệu')) {
        minPrice = num * 1_000_000;
      } else if (unit.includes('k') || unit.includes('nghìn')) {
        minPrice = num * 1_000;
      } else if (num < 1000) {
        minPrice = num * 1_000_000;
      } else {
        minPrice = num;
      }
    }

    // 2. Trích xuất từ khóa ngành hàng phổ biến
    const keywords: string[] = [];
    const knownTerms = [
      'điện thoại',
      'smartphone',
      'dien thoai',
      'iphone',
      'samsung',
      'xiaomi',
      'oppo',
      'realme',
      'huawei',
      'laptop',
      'máy tính',
      'may tinh',
      'macbook',
      'dell',
      'asus',
      'hp',
      'tai nghe',
      'headphone',
      'earphone',
      'airpods',
      'bose',
      'sony',
      'jbl',
      'đồng hồ',
      'dong ho',
      'smartwatch',
      'apple watch',
      'garmin',
      'máy tính bảng',
      'ipad',
      'tablet',
      'bàn phím',
      'ban phim',
      'chuột',
      'chuot',
      'màn hình',
      'man hinh',
      'loa',
      'sạc',
      'sac',
      'phụ kiện',
      'phu kien',
      'áo thun',
      'ao thun',
      'áo khoác',
      'ao khoac',
      'áo sơ mi',
      'ao so mi',
      'áo polo',
      'ao polo',
      'áo',
      'ao',
      'quần jeans',
      'quan jeans',
      'quần',
      'quan',
      'giày',
      'giay',
      'sneaker',
      'hoodie',
      't-shirt',
      'polo',
      'túi',
      'tui',
      'balo',
      'ví',
      'vi',
      'thời trang',
      'thoi trang',
    ];

    // So khớp nguyên từ ("ví" không khớp "việt", "áo" không khớp "bao da")
    for (const term of knownTerms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(text)) {
        keywords.push(term);
      }
    }

    const matchedKnown = keywords.length > 0;
    // Không nêu tên mặt hàng nhưng nêu nhu cầu/dịp quen thuộc → các loại sản phẩm phù hợp đang bán
    const needs = matchedKnown ? [] : needKeywords(message);
    if (needs.length) keywords.push(...needs);
    // Nếu không khớp từ khóa chuyên biệt, lấy các từ có nghĩa (so khớp nguyên từ, không cắt giữa chữ)
    if (keywords.length === 0) {
      const FILLER = new Set(
        'đồ do dự du mặc mac gì gi đẹp dep tôi toi muốn muon tìm tim có co không khong ạ à giúp giup với voi bạn ban nào nao mình minh shop xem mua cần can dưới duoi trên tren khoảng khoang dạng dang như nhu này nay gợi goi ý y đi di cho của cua là la và va thì thi nhé nhe hả ha ơi oi giá gia tầm tam triệu trieu nghìn nghin ngàn ngan đồng dong k tr vnd'.split(
          ' ',
        ),
      );
      const words = text
        .replace(/[?.,!;:()"']/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter(
          (w) => w.length >= 2 && !FILLER.has(w) && !/^\d+(k|tr|m)?$/.test(w),
        );
      keywords.push(...new Set(words));
    }

    return {
      keywords,
      minPrice,
      maxPrice,
      matchedKnown,
      fromNeeds: needs.length > 0,
    };
  }

  /**
   * AI hiểu ý câu hỏi mua sắm khi câu hỏi không nêu tên mặt hàng ("đồ đi biển", "quà sinh nhật cho mẹ"):
   * trả về từ khóa sản phẩm cụ thể, danh mục có thật của sàn và khoảng giá. AI lỗi → null (tìm theo luật như cũ).
   */
  async understandShoppingQuery(
    message: string,
    history?: Array<{ role: string; content: string }>,
  ) {
    const rows = await this.prisma.category.findMany({
      select: { name: true },
      distinct: ['name'],
      take: 150,
    });
    const categories = rows.map((r) => r.name);
    const samples = await this.productNameSamples();
    const systemPrompt = `Bạn phân tích câu hỏi mua sắm của khách trên sàn thương mại điện tử Vendaria (Việt Nam) để tìm sản phẩm CÓ TRONG KHO.
Danh mục có thật của sàn: ${JSON.stringify(categories)}.
Tên một số sản phẩm đang bán (để biết sàn bán gì và người bán đặt tên ra sao): ${JSON.stringify(samples)}.

Quy tắc:
- keywords là LOẠI SẢN PHẨM sàn đang bán, 3-8 từ khóa, mỗi từ khóa 1-3 chữ, viết đúng như các chữ xuất hiện trong tên sản phẩm/danh mục ở trên (vd. "áo sơ mi", "giày", "ví", "đồng hồ", "nến").
- Khách nêu dịp/nhu cầu (dự tiệc, đi làm, đi biển, quà tặng, trang trí nhà...) thì suy ra các loại sản phẩm hợp dịp đó MÀ SÀN CÓ BÁN. Không gợi ý loại sàn không bán.
- Không dùng từ chung chung ("đồ", "sản phẩm", "hàng", "đẹp") làm từ khóa.
- Mỗi từ khóa phải tự nó là MỘT MÓN ĐỒ đáp ứng đúng nhu cầu của khách. Không dùng chất liệu, kiểu dáng hay nhóm chung ("bao da", "da", "phụ kiện", "doanh nhân", "cao cấp") làm từ khóa.
- Ít mà đúng hơn nhiều mà lạc đề: món nào không thật sự hợp nhu cầu thì bỏ.
- Câu không phải tìm mua (chào hỏi, hỏi đơn hàng...) thì keywords [].
- Giá tính bằng đồng: "300k" = 300000, "2 triệu"/"2tr" = 2000000.

Trả về DUY NHẤT một JSON:
{ "keywords": [...], "categories": ["chỉ chọn trong danh sách danh mục ở trên, có thể rỗng"], "minPrice": số hoặc null, "maxPrice": số hoặc null }

Ví dụ (giả sử sàn bán đồ da, thời trang, đồng hồ, trang sức, nước hoa, nến, gốm):
"đồ đi dự tiệc" → {"keywords":["áo sơ mi","giày","đồng hồ","nhẫn","nước hoa","ví"],"categories":[],"minPrice":null,"maxPrice":null}
"quà sinh nhật cho bố dưới 1 triệu" → {"keywords":["ví","bút","đồng hồ","thắt lưng"],"categories":[],"minPrice":null,"maxPrice":1000000}
"trang trí phòng khách" → {"keywords":["nến","gốm","thảm","bình"],"categories":[],"minPrice":null,"maxPrice":null}
"áo thun nam" → {"keywords":["áo thun"],"categories":[],"minPrice":null,"maxPrice":null}
Không thêm giải thích.`;
    const context = history?.length
      ? `Lịch sử gần đây:\n${history
          .slice(-4)
          .map(
            (h) =>
              `${h.role === 'user' ? 'Khách' : 'AI'}: ${h.content.slice(0, 200)}`,
          )
          .join('\n')}\n---\n`
      : '';
    const { text } = await this.llm.queryLlm(
      systemPrompt,
      `${context}Khách hỏi: "${message.slice(0, 500)}"`,
    );
    return sanitizeAiIntent(this.llm.extractJson(text), categories);
  }

  /** Tên sản phẩm đang bán (rút gọn, không trùng) làm ngữ cảnh cho AI; lưu tạm 10 phút. */
  private sampleCache: { at: number; names: string[] } | null = null;
  private async productNameSamples(): Promise<string[]> {
    if (this.sampleCache && Date.now() - this.sampleCache.at < 10 * 60_000)
      return this.sampleCache.names;
    const rows = await this.prisma.product.findMany({
      where: { deletedAt: null, isPublic: true, moderationStatus: 'APPROVED' },
      select: { name: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const names = [
      ...new Set(rows.map((r) => r.name.split(/\s+/).slice(0, 6).join(' '))),
    ].slice(0, 80);
    this.sampleCache = { at: Date.now(), names };
    return names;
  }

  /**
   * Chỉ giữ từ khóa khớp ít nhất một sản phẩm đang bán (mọi chữ của từ khóa có trong tên sản phẩm,
   * tên danh mục hoặc tên thương hiệu — cùng cách trang sản phẩm tìm), để AI gợi ý loại sàn không bán thì bỏ.
   */
  private async keepAvailable(keywords: string[]): Promise<string[]> {
    const checks = await Promise.all(
      keywords.map(async (kw) => {
        const terms = kw.split(/\s+/).filter(Boolean);
        if (!terms.length) return false;
        const conds = await Promise.all(
          terms.map(async (term) => {
            const cats = await this.prisma.category.findMany({
              where: { name: { contains: term, mode: 'insensitive' } },
              select: { id: true },
            });
            return {
              OR: [
                { name: { contains: term, mode: 'insensitive' as const } },
                { categoryIds: { hasSome: cats.map((c) => c.id) } },
                {
                  brand: {
                    name: { contains: term, mode: 'insensitive' as const },
                  },
                },
              ],
            };
          }),
        );
        const found = await this.prisma.product.findFirst({
          where: {
            deletedAt: null,
            isPublic: true,
            moderationStatus: 'APPROVED',
            AND: conds,
          },
          select: { id: true },
        });
        return !!found;
      }),
    );
    return keywords.filter((_, i) => checks[i]);
  }

  /** Câu ngắn (≤ 4 chữ, không có số/giá) mà mọi chữ đều có trong tên ít nhất một sản phẩm đang bán. */
  private async matchesProductNames(q: string): Promise<boolean> {
    const terms = keywordTerms(q);
    if (!terms.length || terms.length > 4 || /\d/.test(q)) return false;
    const sets = await Promise.all(
      terms.map(
        (term) => this.prisma.$queryRaw<Array<{ id: number }>>`
          SELECT "id" FROM "Product"
          WHERE "deletedAt" IS NULL AND "isPublic" = true AND "moderationStatus" = 'APPROVED'
            AND "name" ~* ${wholeWordPattern(term)}`,
      ),
    );
    const common = sets
      .map((rows) => new Set(rows.map((r) => r.id)))
      .reduce((a, b) => new Set([...a].filter((id) => b.has(id))));
    return common.size > 0;
  }

  /**
   * Tìm kiếm nâng cao bằng AI: câu tự nhiên ("áo khoác nam dưới 500k, rẻ nhất trước") → bộ lọc của trang sản phẩm.
   * Luật đọc giá trước (chính xác), AI bổ sung từ khóa và danh mục có thật; AI lỗi vẫn trả bộ lọc theo luật.
   */
  async parseSearchQuery(query: string): Promise<SearchIntentResponseDto> {
    const q = query.trim().slice(0, 300);
    // Khách gõ đúng tên mặt hàng sàn đang bán ("bút", "kính râm") → tìm thẳng theo tên sản phẩm,
    // không để AI mở rộng sang loại khác ("bút" → ví, khăn, phụ kiện…).
    if (await this.matchesProductNames(q)) {
      return {
        keyword: q,
        keywords: keywordTerms(q),
        categoryId: null,
        categoryName: null,
        brandId: null,
        brandName: null,
        minPrice: null,
        maxPrice: null,
        sortBy: null,
        order: null,
        usedAi: false,
        matchAny: false,
      };
    }
    const rule = this.extractSearchIntent(q);
    const understood = await this.understandShoppingQuery(q).catch(() => null);
    const merged = mergeIntent(rule, understood);
    let categoryId: number | null = null;
    let categoryName: string | null = null;
    if (merged.categories.length) {
      const cat = await this.prisma.category.findFirst({
        where: { name: merged.categories[0] },
        select: { id: true, name: true },
      });
      if (cat) {
        categoryId = cat.id;
        categoryName = cat.name;
      }
    }
    // Thương hiệu có thật nêu trong câu → lọc theo thương hiệu (vd. "điện thoại Samsung")
    const brandRows = await this.prisma.brand.findMany({
      select: { id: true, name: true },
    });
    const brand = findBrandInQuery(q, brandRows);
    // Có AI: dùng từ khóa AI gợi ý; từ tách theo luật chỉ giữ khi là tên mặt hàng quen thuộc
    // (tránh từ rời như "đồ" khớp nhầm danh mục "Đồ Da"). Không có AI: dùng từ tách theo luật.
    const aiKeywords = await this.keepAvailable(understood?.keywords ?? []);
    const source = aiKeywords.length
      ? [...new Set([...aiKeywords, ...(rule.matchedKnown ? rule.keywords : [])])]
      : rule.fromNeeds
        ? await this.keepAvailable(rule.keywords).then((k) =>
            k.length ? k : rule.keywords,
          )
        : rule.keywords;
    // Nhiều loại sản phẩm thay thế nhau (vd. sơ mi, giày, đồng hồ) thì không khóa vào một danh mục,
    // nếu không chỉ còn đúng một loại.
    if ((aiKeywords.length > 0 || rule.fromNeeds) && source.length > 1) {
      categoryId = null;
      categoryName = null;
    }
    // Bỏ khỏi từ khóa phần đã thành bộ lọc (danh mục, thương hiệu), tránh lọc hai lần làm mất kết quả
    const keywords = stripFilterTerms(source, [categoryName, brand?.name]).slice(
      0,
      6,
    );
    // Từ khóa do AI hoặc từ điển nhu cầu gợi ý là các loại thay thế nhau → trang sản phẩm khớp bất kỳ loại nào
    // (tham số anyKeyword). Còn lại: ghép thành một câu tìm như tìm thường (mọi từ đều phải khớp).
    const anyOf = aiKeywords.length > 0 || rule.fromNeeds;
    const lower = q.toLowerCase();
    const cheap = /rẻ nhất|giá thấp|giá rẻ|tiết kiệm/.test(lower);
    const pricey = /đắt nhất|cao cấp nhất|giá cao/.test(lower);
    return {
      keyword: anyOf ? null : keywords.join(' ') || null,
      keywords,
      categoryId,
      categoryName,
      brandId: brand?.id ?? null,
      brandName: brand?.name ?? null,
      minPrice: merged.minPrice ?? null,
      maxPrice: merged.maxPrice ?? null,
      sortBy: cheap || pricey ? 'price' : null,
      order: cheap ? 'asc' : pricey ? 'desc' : null,
      usedAi: aiKeywords.length > 0 || !!understood?.categories.length,
      matchAny: anyOf,
    };
  }
}
