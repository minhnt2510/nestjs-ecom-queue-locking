import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  ChatReplyResponseDto,
  GenerateChatReplyDto,
  GenerateProductContentDto,
  GenerateShopDescriptionDto,
  PriceSuggestionResponseDto,
  ProductContentResponseDto,
  ShopDescriptionResponseDto,
  SuggestPriceDto,
} from './dto/ai.dto.js';
import { LlmClient } from './llm.client.js';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
  ) {}

  /** On-demand admin summary. Input contains aggregate counts and order IDs only, never PII. */
  async summarizeCodRisk(evidence: {
    rule: string;
    eventCount: number;
    denominator: number;
    ratio: number;
    snapshotValue: number;
    orderIds: number[];
  }): Promise<{ text: string; model: string }> {
    const result = await this.llm.queryLlm(
      'Bạn hỗ trợ quản trị viên rà soát cảnh báo COD. Chỉ dùng dữ liệu được cung cấp. Trả lời ngắn gọn bằng tiếng Việt với ba mục: Bằng chứng, Cần kiểm tra, Giới hạn kết luận. Không kết luận gian lận, không chấm xác suất, không đề xuất tự khóa hay hủy đơn. Mã đơn là mã nội bộ, không phải thông tin nhận dạng khách hàng.',
      JSON.stringify(evidence),
    );
    if (!result.text.trim())
      throw new Error(
        'Dịch vụ AI chưa khả dụng; bằng chứng theo quy tắc vẫn có thể xem.',
      );
    return result;
  }

  /**
   * Hỗ trợ admin phân xử khiếu nại trả hàng: AI đọc hồ sơ (đã che thông tin liên hệ) và tín hiệu theo luật,
   * trả về tóm tắt, mâu thuẫn, đề xuất kèm lý do. Không trả lời hoặc trả sai định dạng → null để bên gọi
   * dùng kết quả theo luật. Quyết định cuối luôn do admin bấm.
   */
  async reviewReturnDispute(
    adminId: number,
    caseFacts: Record<string, unknown>,
  ): Promise<{
    summary: string;
    conflicts: string[];
    reasons: string[];
    checks: string[];
    suggestion: 'APPROVE_RETURN' | 'REJECT' | 'UNCLEAR';
    model: string;
  } | null> {
    const systemPrompt = `Bạn hỗ trợ quản trị viên sàn thương mại điện tử phân xử khiếu nại trả hàng giữa người mua và shop.
Chỉ dùng dữ liệu được cung cấp, không suy đoán thêm sự kiện. Mục "signals" là tín hiệu do hệ thống tính theo luật, dùng để tham khảo.
Bạn không nhìn thấy ảnh/video minh chứng, chỉ biết số lượng; nếu kết luận phụ thuộc vào ảnh thì ghi vào "checks".
Trả về DUY NHẤT một JSON:
{
  "summary": "3-5 câu tóm tắt vụ việc, trung lập",
  "conflicts": ["điểm hai bên nói khác nhau hoặc dữ liệu mâu thuẫn"],
  "suggestion": "APPROVE_RETURN" | "REJECT" | "UNCLEAR",
  "reasons": ["lý do cho đề xuất, dẫn đúng dữ kiện"],
  "checks": ["việc admin nên tự kiểm tra trước khi quyết định"]
}
Chọn "UNCLEAR" khi dữ liệu không đủ. Viết tiếng Việt, ngắn gọn.
Thời điểm trong dữ liệu đã là giờ Việt Nam: nhắc lại đúng ngày giờ đó, không tự đổi múi giờ.
Không nhắc tên trường hay mã viết hoa trong dữ liệu (như shopEvidenceCount, ruleSuggestion, NOT_AS_DESCRIBED); diễn đạt bằng lời thường, ví dụ "shop gửi 2 ảnh minh chứng".`;
    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      JSON.stringify(caseFacts),
    );
    const result = this.llm.extractJson(text);
    const list = (v: unknown) =>
      Array.isArray(v)
        ? v
            .filter(
              (x): x is string => typeof x === 'string' && x.trim() !== '',
            )
            .slice(0, 8)
        : [];
    const suggestion = ['APPROVE_RETURN', 'REJECT', 'UNCLEAR'].includes(
      result?.suggestion,
    )
      ? result.suggestion
      : null;
    if (
      !result ||
      typeof result.summary !== 'string' ||
      !result.summary.trim() ||
      !suggestion
    )
      return null;
    const review = {
      summary: result.summary.trim(),
      conflicts: list(result.conflicts),
      reasons: list(result.reasons),
      checks: list(result.checks),
      suggestion: suggestion as 'APPROVE_RETURN' | 'REJECT' | 'UNCLEAR',
      model,
    };
    return review;
  }

  /**
   * 1. Sinh nội dung sản phẩm SEO từ từ khóa & ngành hàng
   */
  async generateProductContent(
    userId: number,
    dto: GenerateProductContentDto,
  ): Promise<ProductContentResponseDto> {
    const systemPrompt = `Bạn là trợ lý AI chuyên gia e-commerce tiếng Việt. Nhiệm vụ của bạn là tạo tiêu đề sản phẩm SEO, mô tả ngắn, mô tả chi tiết chuẩn bán hàng, highlights và các hashtags liên quan. Hãy trả về JSON đúng định dạng:
{
  "title": "string (tiêu đề chuẩn SEO, hấp dẫn, 60-120 ký tự)",
  "shortDescription": "string (tóm tắt USP 1-2 câu)",
  "description": "string (mô tả sản phẩm chuẩn Markdown với 3 phần: Giới thiệu, Đặc điểm nổi bật, Hướng dẫn sử dụng & Bảo quản)",
  "highlights": ["string", "string", "string"],
  "suggestedTags": ["#tag1", "#tag2", "#tag3"]
}`;

    const userPrompt = `Từ khóa sản phẩm: "${dto.keywords}". Ngành hàng: "${dto.category || 'Tổng hợp'}". Phong cách: "${dto.tone}". Mức giá dự kiến: ${dto.targetPrice ? dto.targetPrice + 'đ' : 'Chưa định'}.`;

    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.llm.extractJson(text);

    if (!result) {
      const kw = dto.keywords.trim();
      const cap = kw.charAt(0).toUpperCase() + kw.slice(1);
      result = {
        title: `[Chính Hãng] ${cap} Cao Cấp - Phong Cách ${dto.tone === 'luxury' ? 'Sang Trọng' : 'Hiện Đại'}`,
        shortDescription: `${cap} thiết kế tinh tế, độ bền vượt trội, bảo hành chính hãng. Lựa chọn hoàn hảo cho nhu cầu hàng ngày.`,
        description: `### Giới thiệu sản phẩm\n${cap} là dòng sản phẩm được ưa chuộng hàng đầu hiện nay, mang lại trải nghiệm tối ưu cho người dùng.\n\n### Đặc điểm nổi bật\n- Chất liệu cao cấp, an toàn tuyệt đối khi sử dụng.\n- Thiết kế công thái học, sang trọng và tiện lợi.\n- Độ hoàn thiện tỉ mỉ từng đường nét.\n\n### Hướng dẫn bảo quản\n- Bảo quản nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp.\n- Vệ sinh định kỳ bằng khăn mềm để sản phẩm luôn như mới.`,
        highlights: [
          'Chất lượng kiểm định nghiêm ngặt',
          'Đổi mới trong 7 ngày nếu có lỗi sản xuất',
          'Giao hàng nhanh toàn quốc',
        ],
        suggestedTags: [
          `#${kw.replace(/\s+/g, '')}`,
          '#hangchinhhang',
          '#giare',
          '#chatluong',
        ],
      };
    }

    const response: ProductContentResponseDto = {
      title: result.title,
      shortDescription: result.shortDescription,
      description: result.description,
      highlights: result.highlights || [],
      suggestedTags: result.suggestedTags || [],
      modelUsed: model,
    };

    return response;
  }

  /**
   * 2. Gợi ý giá bán tối ưu dựa trên phân tích thị trường
   */
  async suggestPrice(
    userId: number,
    dto: SuggestPriceDto,
  ): Promise<PriceSuggestionResponseDto> {
    const existingSkus = await this.prisma.sKU.findMany({
      where: {
        product: {
          OR: [
            {
              translations: {
                some: {
                  name: { contains: dto.productName, mode: 'insensitive' },
                },
              },
            },
            ...(dto.categoryId
              ? [{ categoryIds: { has: dto.categoryId } }]
              : []),
          ],
          deletedAt: null,
        },
      },
      select: { price: true },
      take: 20,
    });

    const prices = existingSkus.map((s) => s.price).filter((p) => p > 0);
    const minMarket = prices.length > 0 ? Math.min(...prices) : null;
    const maxMarket = prices.length > 0 ? Math.max(...prices) : null;
    const avgMarket =
      prices.length > 0
        ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)
        : null;

    const systemPrompt = `Bạn là chuyên gia phân tích định giá e-commerce (Pricing Strategist). Hãy đưa ra gợi ý giá bán tối ưu cho sản phẩm dựa trên dữ liệu thị trường và chi phí. Trả về JSON:
{
  "recommendedPrice": number (giá bán đề xuất, làm tròn đến hàng nghìn),
  "virtualPrice": number (giá niêm yết/giá gạch để tạo cảm giác khuyến mãi, cao hơn recommended 15-30%),
  "reasoning": "string (giải thích ngắn gọn lý do chọn mức giá này)",
  "pricingStrategy": "string (vd: Định giá cạnh tranh, Thâm nhập thị trường, Định giá cao cấp)"
}`;

    const userPrompt = `Tên sản phẩm: "${dto.productName}". Giá vốn: ${dto.costPrice ? dto.costPrice + 'đ' : 'Chưa rõ'}. Biên lợi nhuận mong muốn: ${dto.targetMargin ? dto.targetMargin + '%' : '25%'}. Dữ liệu giá thị trường hiện tại từ sàn: Min: ${minMarket || 'N/A'}đ, Max: ${maxMarket || 'N/A'}đ, Trung bình: ${avgMarket || 'N/A'}đ.`;

    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.llm.extractJson(text);

    if (!result) {
      let recPrice = avgMarket || 199000;
      if (dto.costPrice && dto.targetMargin) {
        recPrice =
          Math.round((dto.costPrice * (1 + dto.targetMargin / 100)) / 1000) *
          1000;
      }
      const virtPrice = Math.round((recPrice * 1.25) / 1000) * 1000;
      result = {
        recommendedPrice: recPrice,
        virtualPrice: virtPrice,
        reasoning: `Mức giá ${recPrice.toLocaleString('vi-VN')}đ đảm bảo khả năng cạnh tranh tốt trong ngành, phù hợp với mặt bằng chung và tối ưu tỷ lệ chuyển đổi đơn hàng.`,
        pricingStrategy: 'Định giá thâm nhập cạnh tranh (Competitive Pricing)',
      };
    }

    const margin =
      dto.costPrice && result.recommendedPrice
        ? Math.round(
            ((result.recommendedPrice - dto.costPrice) /
              result.recommendedPrice) *
              100,
          )
        : null;

    const response: PriceSuggestionResponseDto = {
      recommendedPrice: result.recommendedPrice,
      virtualPrice: result.virtualPrice,
      minMarketPrice: minMarket,
      maxMarketPrice: maxMarket,
      avgMarketPrice: avgMarket,
      profitMarginPercent: margin,
      reasoning: result.reasoning,
      pricingStrategy: result.pricingStrategy,
      modelUsed: model,
    };

    return response;
  }

  /**
   * 3. AI tự động soạn câu trả lời khách hàng
   */
  async generateChatReply(
    userId: number,
    shopId: number,
    dto: GenerateChatReplyDto,
  ): Promise<ChatReplyResponseDto> {
    let stockSummary = '';
    let hasStock = true;

    if (dto.productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: dto.productId },
        include: {
          skus: { orderBy: { id: 'asc' } },
          translations: { take: 1 },
        },
      });
      if (product) {
        const totalStock = product.skus.reduce((acc, s) => acc + s.stock, 0);
        hasStock = totalStock > 0;
        const pName = product.translations[0]?.name || product.id.toString();
        stockSummary = `Sản phẩm "${pName}" hiện còn ${totalStock} sản phẩm trong kho.`;
      }
    }

    const systemPrompt = `Bạn là nhân viên chăm sóc khách hàng chuyên nghiệp, tận tâm của gian hàng trên sàn thương mại điện tử. Hãy soạn câu trả lời khách hàng bằng tiếng Việt tự nhiên, lịch sự. Trả về JSON:
{
  "suggestedReply": "string (câu trả lời hoàn chỉnh)",
  "suggestVoucher": boolean (có nên đề xuất mã giảm giá để chốt đơn không)
}`;

    const userPrompt = `Khách hỏi: "${dto.customerMessage}". Ngữ cảnh hội thoại trước đó: "${dto.conversationContext || 'Khách mới nhắn'}". Tình trạng tồn kho thực tế: "${stockSummary || 'Chưa rõ sản phẩm cụ thể'}". Phong cách trả lời: "${dto.tone}".`;

    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.llm.extractJson(text);

    if (!result) {
      result = {
        suggestedReply: `Dạ chào bạn, cảm ơn bạn đã quan tâm đến sản phẩm của shop ạ! ${hasStock ? 'Dạ sản phẩm này shop vẫn còn sẵn hàng ạ. Bạn đặt sớm shop gửi ngay trong hôm nay nhé!' : 'Dạ hiện mẫu này đang tạm hết hàng, shop đang về thêm trong 2-3 ngày tới ạ.'} Nếu cần thêm thông tin gì bạn cứ nhắn shop nhé!`,
        suggestVoucher: true,
      };
    }

    const response: ChatReplyResponseDto = {
      suggestedReply: result.suggestedReply,
      stockStatus: stockSummary || (hasStock ? 'Còn hàng' : 'Hết hàng'),
      suggestVoucher: Boolean(result.suggestVoucher),
      modelUsed: model,
    };

    return response;
  }

  /**
   * 5. Sinh mô tả gian hàng và slogan tự động
   */
  async generateShopDescription(
    userId: number,
    dto: GenerateShopDescriptionDto,
  ): Promise<ShopDescriptionResponseDto> {
    const systemPrompt = `Bạn là chuyên gia xây dựng thương hiệu e-commerce. Hãy tạo lời giới thiệu gian hàng chuyên nghiệp và slogan hấp dẫn bằng tiếng Việt. Trả về JSON:
{
  "shopDescription": "string (đoạn giới thiệu gian hàng hấp dẫn 3-4 câu)",
  "tagline": "string (slogan ngắn gọn, bắt tai)",
  "suggestedPolicies": ["string", "string", "string"]
}`;

    const userPrompt = `Tên gian hàng: "${dto.shopName}". Ngành hàng kinh doanh: "${dto.categories.join(', ')}". Phong cách: "${dto.style || 'Chuyên nghiệp, thân thiện'}". Điểm khác biệt (USP): "${dto.usp || 'Chất lượng hàng đầu, giá cả hợp lý'}".`;

    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.llm.extractJson(text);

    if (!result) {
      result = {
        shopDescription: `Chào mừng bạn đến với ${dto.shopName}! Chúng tôi tự hào mang đến các sản phẩm ${dto.categories.join(', ')} chất lượng cao, chọn lọc kỹ lưỡng với mức giá tốt nhất. Với phương châm "Khách hàng là trọng tâm", ${dto.shopName} luôn nỗ lực mang lại trải nghiệm mua sắm tuyệt vời và đáng tin cậy.`,
        tagline: `${dto.shopName} - Trao Trọn Uy Tín, Vững Bước Niềm Tin`,
        suggestedPolicies: [
          'Đổi trả miễn phí trong vòng 7 ngày nếu lỗi từ nhà sản xuất',
          'Cam kết 100% hàng đúng mô tả, hình ảnh thật',
          'Đóng gói 2 lớp chống sốc, giao hàng toàn quốc nhanh chóng',
        ],
      };
    }

    const response: ShopDescriptionResponseDto = {
      shopDescription: result.shopDescription,
      tagline: result.tagline,
      suggestedPolicies: result.suggestedPolicies || [],
      modelUsed: model,
    };

    return response;
  }

  // ─── BUYER CONCIERGE & CART OPTIMIZER (RAG-POWERED) ───────────────
}
