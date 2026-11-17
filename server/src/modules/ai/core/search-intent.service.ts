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

    for (const term of knownTerms) {
      if (text.includes(term)) {
        keywords.push(term);
      }
    }

    const matchedKnown = keywords.length > 0;
    // Nếu không khớp từ khóa chuyên biệt, lấy các từ có nghĩa
    if (keywords.length === 0) {
      const clean = text
        .replace(/[?.,!]/g, '')
        .replace(
          /(?:tôi|toi|muốn|muon|tìm|tim|có|co|không|khong|ạ|a|giúp|giup|với|voi|bạn|ban|nào|nao|mình|minh|shop|xem|mua|cần|can|dưới|duoi|trên|tren|khoảng|khoang|dạng|dang|như|nhu|này|nay|\d+tr|\d+k)/gi,
          ' ',
        )
        .trim();
      const words = clean.split(/\s+/).filter((w) => w.length >= 2);
      if (words.length > 0) {
        keywords.push(words.join(' '));
      }
    }

    return { keywords, minPrice, maxPrice, matchedKnown };
  }

  /**
   * AI hiểu ý câu hỏi mua sắm khi câu hỏi không nêu tên mặt hàng ("đồ đi biển", "quà sinh nhật cho mẹ"):
   * trả về từ khóa sản phẩm cụ thể, danh mục có thật của sàn và khoảng giá. AI lỗi → null (tìm theo luật như cũ).
   */
  async understandShoppingQuery(
    message: string,
    history?: Array<{ role: string; content: string }>,
  ) {
    const rows = await this.prisma.categoryTranslation.findMany({
      where: { deletedAt: null, category: { deletedAt: null } },
      select: { name: true },
      distinct: ['name'],
      take: 150,
    });
    const categories = rows.map((r) => r.name);
    const systemPrompt = `Bạn phân tích câu hỏi mua sắm của khách trên một sàn thương mại điện tử Việt Nam để tìm sản phẩm trong kho.
Danh mục có thật của sàn: ${JSON.stringify(categories)}.
Trả về DUY NHẤT một JSON:
{ "keywords": ["tên loại sản phẩm cụ thể bằng tiếng Việt như người bán hay đặt tên, 3-8 từ khóa, mỗi từ khóa 1-3 chữ"], "categories": ["chỉ chọn trong danh sách danh mục ở trên, có thể rỗng"], "minPrice": số đồng hoặc null, "maxPrice": số đồng hoặc null }
Ví dụ: "đồ đi biển dưới 300k" → keywords ["kính râm","dép","đồ bơi","mũ"], maxPrice 300000.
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

  /**
   * Tìm kiếm nâng cao bằng AI: câu tự nhiên ("áo khoác nam dưới 500k, rẻ nhất trước") → bộ lọc của trang sản phẩm.
   * Luật đọc giá trước (chính xác), AI bổ sung từ khóa và danh mục có thật; AI lỗi vẫn trả bộ lọc theo luật.
   */
  async parseSearchQuery(query: string): Promise<SearchIntentResponseDto> {
    const q = query.trim().slice(0, 300);
    const rule = this.extractSearchIntent(q);
    const understood = await this.understandShoppingQuery(q).catch(() => null);
    const merged = mergeIntent(rule, understood);
    let categoryId: number | null = null;
    let categoryName: string | null = null;
    if (merged.categories.length) {
      const cat = await this.prisma.categoryTranslation.findFirst({
        where: {
          name: merged.categories[0],
          deletedAt: null,
          category: { deletedAt: null },
        },
        select: { categoryId: true, name: true },
      });
      if (cat) {
        categoryId = cat.categoryId;
        categoryName = cat.name;
      }
    }
    // Thương hiệu có thật nêu trong câu → lọc theo thương hiệu (vd. "điện thoại Samsung")
    const brandRows = await this.prisma.brandTranslation.findMany({
      where: { deletedAt: null, brand: { deletedAt: null } },
      select: { brandId: true, name: true },
    });
    const brand = findBrandInQuery(
      q,
      brandRows.map((b) => ({ id: b.brandId, name: b.name })),
    );
    // Bỏ khỏi từ khóa phần đã thành bộ lọc (danh mục, thương hiệu), tránh lọc hai lần làm mất kết quả
    const keywords = stripFilterTerms(merged.keywords, [
      categoryName,
      brand?.name,
    ]).slice(0, 6);
    const lower = q.toLowerCase();
    const cheap = /rẻ nhất|giá thấp|giá rẻ|tiết kiệm/.test(lower);
    const pricey = /đắt nhất|cao cấp nhất|giá cao/.test(lower);
    return {
      keyword: keywords[0] ?? null,
      keywords,
      categoryId,
      categoryName,
      brandId: brand?.id ?? null,
      brandName: brand?.name ?? null,
      minPrice: merged.minPrice ?? null,
      maxPrice: merged.maxPrice ?? null,
      sortBy: cheap || pricey ? 'price' : null,
      order: cheap ? 'asc' : pricey ? 'desc' : null,
      usedAi: !!understood,
    };
  }
}
