import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { ConfigService } from '../../shared/config/config.service.js';
import { MessageService } from '../../shared/messages/index.js';
import { AiGenerationLogRepository } from '../../shared/repositories/ai-generation-log.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import {
  BusinessInsightsResponseDto,
  ChatReplyResponseDto,
  GenerateChatReplyDto,
  GenerateProductContentDto,
  GenerateShopDescriptionDto,
  OptimizeCartDto,
  OptimizeCartResponseDto,
  PriceSuggestionResponseDto,
  ProductContentResponseDto,
  ShopDescriptionResponseDto,
  ShoppingAssistantDto,
  ShoppingAssistantResponseDto,
  SuggestPriceDto,
} from './dto/ai.dto.js';
import { mergeIntent, sanitizeAiIntent } from './shopping-intent.js';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly messageService: MessageService,
    private readonly aiLogRepo: AiGenerationLogRepository,
    private readonly prisma: PrismaService,
  ) {}

  /** CKey only: one outbound attempt, no paid provider fallback or retry. */
  private async queryLlm(
    systemPrompt: string,
    userPrompt: string,
    _legacyEngine?: 'ckey' | 'groq' | 'openai' | 'gemini',
    imageBase64?: string,
  ): Promise<{ text: string; model: string }> {
    const vision = !!imageBase64;
    const key = this.configService.get(
      vision ? 'CKEY_VISION_API_KEY' : 'CKEY_TEXT_API_KEY',
    );
    const base = this.configService.get(
      vision ? 'CKEY_VISION_BASE_URL' : 'CKEY_TEXT_BASE_URL',
    );
    const model = this.configService.get(
      vision ? 'CKEY_VISION_MODEL' : 'CKEY_TEXT_MODEL',
    );
    const timeout = this.configService.get(
      vision ? 'CKEY_VISION_TIMEOUT_MS' : 'CKEY_TEXT_TIMEOUT_MS',
    );
    const unavailable = { text: '', model: 'heuristic-engine-v1' };
    if (
      !key?.trim() ||
      (vision && !this.configService.get('CKEY_VISION_VERIFIED'))
    )
      return unavailable;
    try {
      const endpoint = new URL(base);
      if (
        endpoint.protocol !== 'https:' &&
        this.configService.get('NODE_ENV') !== 'test'
      )
        return unavailable;
      let content: string | Array<Record<string, unknown>> = userPrompt;
      if (imageBase64) {
        const imageUrl = imageBase64.startsWith('data:')
          ? imageBase64
          : 'data:image/jpeg;base64,' + imageBase64;
        const match =
          /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            imageUrl,
          );
        if (!match || Buffer.from(match[2], 'base64').length > 5 * 1024 * 1024)
          return unavailable;
        content = [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageUrl } },
        ];
      }
      const response = await fetch(
        endpoint.toString().replace(/\/$/, '') + '/chat/completions',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(timeout),
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + key,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content },
            ],
          }),
        },
      );
      if (!response.ok) {
        await response.body?.cancel();
        this.logger.warn(
          'CKey request failed: HTTP ' + response.status + '; no retry',
        );
        return unavailable;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: unknown } }[];
      };
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) return unavailable;
      return { text, model: 'ckey/' + model };
    } catch {
      this.logger.warn('CKey unavailable or timed out; no retry');
      return unavailable;
    }
  }

  /**
   * Gọi mô hình văn bản cho module khác (trợ lý người bán…): một lần, không thử lại.
   * Trả text rỗng khi AI không khả dụng để nơi gọi dùng câu trả lời dự phòng.
   */
  complete(systemPrompt: string, userPrompt: string) {
    return this.queryLlm(systemPrompt, userPrompt);
  }

  /** On-demand admin summary. Input contains aggregate counts and order IDs only, never PII. */
  async summarizeCodRisk(evidence: {
    rule: string;
    eventCount: number;
    denominator: number;
    ratio: number;
    snapshotValue: number;
    orderIds: number[];
  }): Promise<{ text: string; model: string }> {
    const result = await this.queryLlm(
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
Chọn "UNCLEAR" khi dữ liệu không đủ. Viết tiếng Việt, ngắn gọn.`;
    const { text, model } = await this.queryLlm(systemPrompt, JSON.stringify(caseFacts));
    const result = this.extractJson(text);
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, 8) : []);
    const suggestion = ['APPROVE_RETURN', 'REJECT', 'UNCLEAR'].includes(result?.suggestion) ? result.suggestion : null;
    if (!result || typeof result.summary !== 'string' || !result.summary.trim() || !suggestion) return null;
    const review = {
      summary: result.summary.trim(),
      conflicts: list(result.conflicts),
      reasons: list(result.reasons),
      checks: list(result.checks),
      suggestion: suggestion as 'APPROVE_RETURN' | 'REJECT' | 'UNCLEAR',
      model,
    };
    await this.aiLogRepo.create({
      userId: adminId,
      type: 'RETURN_DISPUTE_REVIEW',
      input: caseFacts as Prisma.InputJsonValue,
      output: review as unknown as Prisma.InputJsonValue,
      model,
    });
    return review;
  }

  /**
   * Tóm tắt đánh giá sản phẩm cho người mua: một đoạn ngắn + ưu điểm + nhược điểm, chỉ từ nội dung đánh giá thật.
   * AI không trả lời hoặc sai định dạng → null (bên gọi giữ bản cũ hoặc chỉ hiện số sao).
   */
  async summarizeProductReviews(
    logUserId: number | null,
    input: { productName: string; averageRating: number; reviews: Array<{ rating: number; content: string }> },
  ): Promise<{ summary: string; pros: string[]; cons: string[]; model: string } | null> {
    const systemPrompt = `Bạn tóm tắt đánh giá sản phẩm cho người mua trên sàn thương mại điện tử.
Chỉ dựa trên nội dung các đánh giá được cung cấp, không bịa thêm tính năng hay số liệu. Nhận xét nào ít người nhắc thì nói "một số khách".
Bỏ qua đánh giá vô nghĩa hoặc quảng cáo. Không nhắc tên người đánh giá.
Trả về DUY NHẤT một JSON:
{ "summary": "2-3 câu tổng quan khách hàng nói gì", "pros": ["ưu điểm, tối đa 4 ý, mỗi ý dưới 12 từ"], "cons": ["nhược điểm, tối đa 3 ý, có thể rỗng"] }
Viết tiếng Việt.`;
    const { text, model } = await this.queryLlm(systemPrompt, JSON.stringify(input));
    const result = this.extractJson(text);
    const list = (v: unknown, max: number) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()).slice(0, max) : [];
    if (!result || typeof result.summary !== 'string' || !result.summary.trim()) return null;
    const out = { summary: result.summary.trim(), pros: list(result.pros, 4), cons: list(result.cons, 3), model };
    if (logUserId) {
      await this.aiLogRepo.create({
        userId: logUserId,
        type: 'REVIEW_SUMMARY',
        input: { productName: input.productName, reviewCount: input.reviews.length } as Prisma.InputJsonValue,
        output: out as unknown as Prisma.InputJsonValue,
        model,
      });
    }
    return out;
  }

  /**
   * Helper parse JSON from LLM output (handles markdown code blocks and raw text)
   */
  private extractJson(text: string): any {
    if (!text) return null;
    try {
      const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      const jsonString = match ? match[1] : text;
      return JSON.parse(jsonString.trim());
    } catch {
      // Try to find the first '{' and last '}'
      try {
        const first = text.indexOf('{');
        const last = text.lastIndexOf('}');
        if (first !== -1 && last !== -1 && last > first) {
          return JSON.parse(text.slice(first, last + 1));
        }
      } catch (err) {
        this.logger.warn(`JSON extraction failed: ${(err as Error).message}`);
      }
    }
    return null;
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

    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.extractJson(text);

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

    await this.aiLogRepo.create({
      userId,
      type: 'PRODUCT_CONTENT',
      input: dto as any,
      output: response as any,
      model,
    });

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
              ? [{ categories: { some: { categoryId: dto.categoryId } } }]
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

    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.extractJson(text);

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

    await this.aiLogRepo.create({
      userId,
      type: 'SUGGEST_PRICE',
      input: dto as any,
      output: response as any,
      model,
    });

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
          skus: true,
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

    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.extractJson(text);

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

    await this.aiLogRepo.create({
      userId,
      type: 'CHAT_REPLY',
      input: dto as any,
      output: response as any,
      model,
    });

    return response;
  }

  /**
   * 4. AI Business Health Monitor: Phân tích sức khỏe kinh doanh của gian hàng
   */
  async getBusinessInsights(
    userId: number,
    shopId: number,
  ): Promise<BusinessInsightsResponseDto> {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const [orders, productsCount, viewsCount] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          createdAt: { gte: since },
          deletedAt: null,
          snapshots: { some: { sku: { product: { createdById: shopId } } } },
        },
        select: { status: true },
      }),
      this.prisma.product.count({
        where: { createdById: shopId, deletedAt: null },
      }),
      this.prisma.productView.aggregate({
        where: {
          product: { createdById: shopId },
          date: { gte: since },
        },
        _sum: { views: true },
      }),
    ]);

    const totalOrders = orders.length;
    const deliveredOrders = orders.filter(
      (o) => o.status === 'DELIVERED',
    ).length;
    const cancelledOrders = orders.filter(
      (o) => o.status === 'CANCELLED',
    ).length;
    const totalViews = viewsCount._sum.views || 0;
    const conversionRate =
      totalViews > 0 ? (totalOrders / totalViews) * 100 : 0;
    const cancelRate =
      totalOrders > 0 ? (cancelledOrders / totalOrders) * 100 : 0;

    const systemPrompt = `Bạn là chuyên gia cố vấn kinh doanh e-commerce (AI Business Advisor). Hãy phân tích các chỉ số vận hành của shop và trả về JSON:
{
  "overallHealth": "EXCELLENT" | "GOOD" | "NEEDS_ATTENTION" | "CRITICAL",
  "healthScore": number (0 đến 100),
  "keyFindings": ["string", "string", "string"],
  "actionableRecommendations": [
    {
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "action": "string (hành động cụ thể seller nên làm ngay)",
      "expectedImpact": "string (kết quả mong đợi)"
    }
  ]
}`;

    const userPrompt = `Số liệu 30 ngày qua của Shop:
- Tổng số sản phẩm đang đăng: ${productsCount}
- Tổng lượt xem sản phẩm: ${totalViews}
- Tổng đơn hàng phát sinh: ${totalOrders}
- Số đơn hoàn tất: ${deliveredOrders}
- Số đơn bị huỷ: ${cancelledOrders} (Tỷ lệ huỷ: ${cancelRate.toFixed(1)}%)
- Tỷ lệ chuyển đổi (Views -> Orders): ${conversionRate.toFixed(2)}%`;

    const { text, model } = await this.queryLlm(systemPrompt, userPrompt);
    let result = this.extractJson(text);

    if (!result) {
      let health: 'EXCELLENT' | 'GOOD' | 'NEEDS_ATTENTION' | 'CRITICAL' =
        'GOOD';
      let score = 75;

      if (totalOrders === 0 && productsCount > 0) {
        health = 'NEEDS_ATTENTION';
        score = 50;
      } else if (cancelRate > 20) {
        health = 'NEEDS_ATTENTION';
        score = 55;
      } else if (conversionRate >= 3) {
        health = 'EXCELLENT';
        score = 90;
      }

      result = {
        overallHealth: health,
        healthScore: score,
        keyFindings: [
          `Gian hàng đang có ${productsCount} sản phẩm hoạt động với ${totalViews} lượt xem trong tháng.`,
          `Tỷ lệ chuyển đổi đạt ${conversionRate.toFixed(2)}% (Mức chuẩn ngành: 1.5% - 3.0%).`,
          `Tỷ lệ huỷ đơn ${cancelRate.toFixed(1)}% ${cancelRate > 15 ? 'ở mức cao cần cải thiện' : 'trong ngưỡng an toàn'}.`,
        ],
        actionableRecommendations: [
          {
            priority: 'HIGH',
            action:
              'Tạo mã voucher giảm giá 5-10% cho khách mua lần đầu để kích thích quyết định mua.',
            expectedImpact: 'Tăng tỷ lệ chuyển đổi thêm 20-30%.',
          },
          {
            priority: 'MEDIUM',
            action:
              'Cập nhật lại hình ảnh bìa và mô tả chuẩn SEO cho các sản phẩm có lượt xem cao.',
            expectedImpact:
              'Giảm tỷ lệ thoát trang và tăng thời gian xem hàng.',
          },
          {
            priority: 'LOW',
            action:
              'Bật tính năng trả lời tự động trong chat để duy trì tỷ lệ phản hồi 100%.',
            expectedImpact: 'Nâng cao độ uy tín của gian hàng trên sàn.',
          },
        ],
      };
    }

    const response: BusinessInsightsResponseDto = {
      overallHealth: result.overallHealth,
      healthScore: result.healthScore,
      keyFindings: result.keyFindings || [],
      actionableRecommendations: result.actionableRecommendations || [],
      modelUsed: model,
    };

    await this.aiLogRepo.create({
      userId,
      type: 'BUSINESS_INSIGHT',
      input: { shopId, totalOrders, totalViews, productsCount } as any,
      output: response as any,
      model,
    });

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

    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let result = this.extractJson(text);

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

    await this.aiLogRepo.create({
      userId,
      type: 'SHOP_DESCRIPTION',
      input: dto as any,
      output: response as any,
      model,
    });

    return response;
  }

  // ─── BUYER CONCIERGE & CART OPTIMIZER (RAG-POWERED) ───────────────

  /**
   * Helper RAG: Trích xuất ý định tìm kiếm và khoảng giá từ tin nhắn người dùng
   */
  private extractSearchIntent(message: string): {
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
  private async understandShoppingQuery(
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
    const context = history?.length ? `Lịch sử gần đây:\n${history.slice(-4).map((h) => `${h.role === 'user' ? 'Khách' : 'AI'}: ${h.content.slice(0, 200)}`).join('\n')}\n---\n` : '';
    const { text } = await this.queryLlm(systemPrompt, `${context}Khách hỏi: "${message.slice(0, 500)}"`);
    return sanitizeAiIntent(this.extractJson(text), categories);
  }

  /**
   * 6. AI Shopping Concierge (RAG-POWERED): Trợ lý mua sắm thông minh với RAG tìm kiếm thực tế
   */
  async shoppingAssistant(
    userId: number | null,
    dto: ShoppingAssistantDto,
  ): Promise<ShoppingAssistantResponseDto> {
    // ─── BƯỚC 1: RAG Intent & Image Recognition ──────────────────────
    const intent = this.extractSearchIntent(dto.message);
    // Câu hỏi không có tên mặt hàng quen thuộc: nhờ AI hiểu ý thành từ khóa + danh mục thật (lỗi thì giữ cách cũ)
    let aiCategories: string[] = [];
    if (dto.message?.trim() && !intent.matchedKnown) {
      const understood = await this.understandShoppingQuery(dto.message, dto.history).catch((err: unknown) => {
        this.logger.warn(`Không hiểu được câu hỏi mua sắm bằng AI: ${err instanceof Error ? err.message : String(err)}`);
        return null;
      });
      const merged = mergeIntent(intent, understood);
      intent.keywords = merged.keywords;
      intent.minPrice = merged.minPrice;
      intent.maxPrice = merged.maxPrice;
      aiCategories = merged.categories;
    }

    // Phân tích từ khóa từ tên file ảnh (nếu có)
    const detectKeywordsFromFileName = (name?: string): string[] => {
      if (!name) return [];
      const lower = name.toLowerCase();
      const matched: string[] = [];
      if (/ao|shirt|tee|polo|hoodie|khoac|jacket|top/i.test(lower))
        matched.push('áo thun', 'áo');
      if (/quan|pant|jean|short|trouser/i.test(lower))
        matched.push('quần', 'quần jeans');
      if (/giay|shoe|sneaker|boot/i.test(lower))
        matched.push('giày', 'sneaker');
      if (/balo|bag|tui|vi|wallet/i.test(lower)) matched.push('balo', 'túi');
      if (/dien_thoai|dienthoai|phone|iphone|samsung|galaxy/i.test(lower))
        matched.push('điện thoại');
      if (/laptop|macbook|dell|thinkpad/i.test(lower)) matched.push('laptop');
      if (/tai_nghe|tainghe|earphone|headphone|airpods/i.test(lower))
        matched.push('tai nghe');
      if (/dong_ho|dongho|watch|smartwatch/i.test(lower))
        matched.push('đồng hồ');
      return matched;
    };

    let detectedProductInfo = '';
    const fileKeywords = detectKeywordsFromFileName(dto.imageName);
    for (const kw of fileKeywords) {
      intent.keywords.push(kw);
    }

    if (dto.imageBase64 || dto.imageName) {
      this.logger.log(
        `Received Image in chat: name="${dto.imageName}", base64Len=${dto.imageBase64?.length || 0}`,
      );

      const visionPrompt = `Người dùng vừa tải lên một hình ảnh trong chat để tìm kiếm sản phẩm tương tự trên sàn thương mại điện tử.
Tên tệp ảnh: "${dto.imageName || 'image.png'}".
Lời nhắn kèm theo của người dùng: "${dto.message || 'Nhận diện sản phẩm trong ảnh này và gợi ý cho tôi'}".
Từ khóa trích xuất từ tên file: [${fileKeywords.join(', ')}].

YÊU CẦU QUAN TRỌNG:
1. Dựa vào tên file ảnh và lời nhắn của khách, hãy xác định ngành hàng/loại sản phẩm (ví dụ: áo thun, áo sơ mi, áo khoác, quần jeans, giày sneaker, điện thoại, laptop, tai nghe...).
2. NẾU cả tên file và lời nhắn ĐỀU KHÔNG nói rõ sản phẩm là gì (ví dụ tên file chỉ là "image.png", "blob", "screenshot" và khách chỉ nói "tìm sản phẩm tương tự"):
   Hãy trả về detectedProduct: null và keywords: []. TUYỆT ĐỐI KHÔNG ĐƯỢC TỰ BỊA RA ĐIỆN THOẠI HAY MÁY TÍNH BẢNG!
3. NẾU xác định được sản phẩm:
   - Trích xuất 2-4 từ khóa tìm kiếm chuẩn bằng tiếng Việt.
   - Soạn câu nhận xét ngắn gọn, tự nhiên.

Trả về JSON DUY NHẤT:
{
  "detectedProduct": "Tên sản phẩm hoặc dòng sản phẩm nhận diện được (hoặc null nếu không xác định được)",
  "keywords": ["từ khóa 1", "từ khóa 2"],
  "visualComment": "Dựa vào hình ảnh bạn gửi, mình nhận diện đây là..."
}`;

      try {
        const vision = await this.queryLlm(
          'Bạn hỗ trợ tìm kiếm sản phẩm. Nếu có ảnh, chỉ mô tả chi tiết nhìn thấy. Nếu chỉ có tên file, không tuyên bố đã nhìn ảnh. Trả về JSON theo yêu cầu.',
          visionPrompt,
          dto.engine,
          dto.imageBase64,
        );
        const visionText = vision.text;

        const visionParsed = this.extractJson(visionText);
        const STOPWORDS = new Set([
          'không',
          'khong',
          'chống',
          'chong',
          'dây',
          'day',
          'có',
          'co',
          'và',
          'va',
          'của',
          'cua',
          'cho',
          'với',
          'voi',
          'loại',
          'loai',
          'các',
          'cac',
          'những',
          'nhung',
          'một',
          'mot',
          'trong',
          'được',
          'duoc',
          'đang',
          'dang',
          'trên',
          'dưới',
          'gì',
          'nào',
          'như',
          'bạn',
          'mình',
          'shop',
          'hàng',
          'thiết',
          'bị',
          'the',
          'and',
          'with',
          'for',
          'noise',
          'cancelling',
          'wireless',
          'true',
          'null',
          'undefined',
        ]);

        if (visionParsed?.keywords && Array.isArray(visionParsed.keywords)) {
          for (const kw of visionParsed.keywords) {
            if (typeof kw === 'string' && kw.trim().length > 1) {
              const cleanKw = kw.trim();
              if (!STOPWORDS.has(cleanKw.toLowerCase())) {
                intent.keywords.push(cleanKw);
              }
              const parts = cleanKw
                .split(/[\s\-_,]+/)
                .filter((t) => t.length >= 3);
              for (const part of parts) {
                const lower = part.toLowerCase();
                if (!STOPWORDS.has(lower)) {
                  intent.keywords.push(part);
                }
              }
            }
          }
        }
        if (
          visionParsed?.detectedProduct &&
          visionParsed.detectedProduct !== 'null'
        ) {
          detectedProductInfo = `Sản phẩm nhận diện từ ảnh: "${visionParsed.detectedProduct}". ${visionParsed.visualComment || ''}`;
        }
      } catch (err) {
        this.logger.warn('Failed to process image recognition', err);
      }
    }

    const STOPWORDS = new Set([
      'không',
      'khong',
      'chống',
      'chong',
      'dây',
      'day',
      'có',
      'co',
      'và',
      'va',
      'của',
      'cua',
      'cho',
      'với',
      'voi',
      'loại',
      'loai',
      'các',
      'cac',
      'những',
      'nhung',
      'một',
      'mot',
      'trong',
      'được',
      'duoc',
      'đang',
      'dang',
      'trên',
      'dưới',
      'gì',
      'nào',
      'như',
      'bạn',
      'mình',
      'shop',
      'hàng',
      'thiết',
      'bị',
      'the',
      'and',
      'with',
      'for',
      'noise',
      'cancelling',
      'wireless',
      'true',
    ]);

    const uniqueKeywords = Array.from(
      new Set(intent.keywords.map((k) => k.trim())),
    ).filter((k) => k.length >= 2 && !STOPWORDS.has(k.toLowerCase()));

    // Lọc bỏ từ khóa con ngắn nếu đã có từ khóa chi tiết hơn (ví dụ: có 'áo thun' thì bỏ 'áo')
    const refinedKeywords = uniqueKeywords.filter((kw) => {
      return !uniqueKeywords.some(
        (other) => other !== kw && other.includes(kw),
      );
    });

    this.logger.log(
      `RAG Query Intent: keywords=[${refinedKeywords.join(', ')}], minPrice=${intent.minPrice}, maxPrice=${intent.maxPrice}`,
    );

    // ─── BƯỚC 2: RAG Database Retrieval (2-Tier Precise Matching) ───
    const priceCondition: any = {};
    if (intent.minPrice) priceCondition.gte = intent.minPrice;
    if (intent.maxPrice) priceCondition.lte = intent.maxPrice;

    // Tầng 1: Ưu tiên tuyệt đối tìm theo TÊN sản phẩm và DANH MỤC sản phẩm
    const primaryConditions: any[] = [];
    for (const kw of refinedKeywords) {
      primaryConditions.push(
        {
          translations: {
            some: { name: { contains: kw, mode: 'insensitive' } },
          },
        },
        {
          categories: {
            some: {
              category: {
                translations: {
                  some: { name: { contains: kw, mode: 'insensitive' } },
                },
              },
            },
          },
        },
      );
    }

    for (const name of aiCategories) {
      primaryConditions.push({
        categories: {
          some: {
            category: {
              translations: {
                some: { name: { equals: name, mode: 'insensitive' } },
              },
            },
          },
        },
      });
    }

    let matchedProducts = await this.prisma.product.findMany({
      where: {
        deletedAt: null,
        isPublic: true,
        ...(primaryConditions.length > 0 ? { OR: primaryConditions } : {}),
        ...(Object.keys(priceCondition).length > 0
          ? { skus: { some: { price: priceCondition, deletedAt: null } } }
          : {}),
      },
      include: {
        translations: { take: 1 },
        skus: {
          where: { deletedAt: null },
          select: { price: true, images: true, stock: true },
          take: 1,
        },
      },
      take: 8,
      orderBy: { createdAt: 'desc' },
    });

    // Tầng 2: Nếu không tìm thấy theo tên & danh mục, mới mở rộng sang mô tả (với từ khóa >= 4 ký tự)
    if (matchedProducts.length === 0 && refinedKeywords.length > 0) {
      const descConditions: any[] = [];
      for (const kw of refinedKeywords) {
        if (kw.length >= 4) {
          descConditions.push({
            translations: {
              some: { description: { contains: kw, mode: 'insensitive' } },
            },
          });
        }
      }
      if (descConditions.length > 0) {
        matchedProducts = await this.prisma.product.findMany({
          where: {
            deletedAt: null,
            isPublic: true,
            OR: descConditions,
            ...(Object.keys(priceCondition).length > 0
              ? { skus: { some: { price: priceCondition, deletedAt: null } } }
              : {}),
          },
          include: {
            translations: { take: 1 },
            skus: {
              where: { deletedAt: null },
              select: { price: true, images: true, stock: true },
              take: 1,
            },
          },
          take: 6,
          orderBy: { createdAt: 'desc' },
        });
      }
    }

    // Nếu không tìm thấy sản phẩm nào khớp chính xác với cả keyword và giá:
    // Thử tìm sản phẩm khớp keyword (bỏ qua giá) để AI giải thích cho khách
    let relatedProducts: typeof matchedProducts = [];
    if (matchedProducts.length === 0 && primaryConditions.length > 0) {
      relatedProducts = await this.prisma.product.findMany({
        where: {
          deletedAt: null,
          isPublic: true,
          OR: primaryConditions,
        },
        include: {
          translations: { take: 1 },
          skus: {
            where: { deletedAt: null },
            select: { price: true, images: true, stock: true },
            take: 1,
          },
        },
        take: 4,
      });
    }

    // Lấy danh sách voucher active từ DB
    const promotions = await this.prisma.promotion.findMany({
      where: {
        isActive: true,
        deletedAt: null,
      },
      select: {
        code: true,
        name: true,
        discountPercent: true,
      },
      take: 5,
    });

    // ─── BƯỚC 3: Context Building for LLM ────────────────────────────
    let ragKnowledgeContext = '';

    if (matchedProducts.length > 0) {
      const itemsList = matchedProducts
        .map((p) => {
          const sku = p.skus[0];
          const pName = p.translations[0]?.name || `Sản phẩm #${p.id}`;
          return `- ID ${p.id}: "${pName}" (Giá: ${(sku?.price || 0).toLocaleString('vi-VN')}đ, Kho: ${sku?.stock || 0})`;
        })
        .join('\n');
      ragKnowledgeContext = `[KẾT QUẢ TÌM KIẾM TRONG KHO (KHỚP YÊU CẦU)]:
Tìm thấy ${matchedProducts.length} sản phẩm phù hợp hoàn toàn với yêu cầu của khách:
${itemsList}`;
    } else if (relatedProducts.length > 0) {
      const itemsList = relatedProducts
        .map((p) => {
          const sku = p.skus[0];
          const pName = p.translations[0]?.name || `Sản phẩm #${p.id}`;
          return `- ID ${p.id}: "${pName}" (Giá: ${(sku?.price || 0).toLocaleString('vi-VN')}đ, Kho: ${sku?.stock || 0})`;
        })
        .join('\n');
      ragKnowledgeContext = `[KẾT QUẢ TÌM KIẾM TRONG KHO (KHÔNG CÓ MỨC GIÁ YÊU CẦU)]:
Không có sản phẩm nào thuộc ngành hàng này có mức giá ${intent.maxPrice ? `dưới ${intent.maxPrice.toLocaleString('vi-VN')}đ` : 'như yêu cầu'}.
Tuy nhiên, trong kho có các sản phẩm cùng loại ở mức giá cao hơn:
${itemsList}
YÊU CẦU ĐẶC BIỆT CHO BẠN: Bạn PHẢI nói rõ cho khách biết là hiện tại sàn KHÔNG CÓ sản phẩm với mức giá này. Sau đó lịch sự giới thiệu các mẫu sản phẩm trên và mức giá của chúng xem khách có cân nhắc không.`;
    } else if (dto.imageBase64 || dto.imageName) {
      ragKnowledgeContext = `[KẾT QUẢ XỬ LÝ HÌNH ẢNH]:
Khách hàng vừa gửi một hình ảnh và nhắn "${dto.message || 'tìm kiếm sản phẩm tương tự'}".
Hệ thống chưa thể xác định chắc chắn loại trang phục hay mặt hàng trong bức ảnh này từ tên tệp.
YÊU CẦU ĐẶC BIỆT CHO BẠN: Hãy phản hồi lịch sự, thân thiện rằng bạn đã nhận được ảnh của khách. Để tìm đúng chính xác mẫu trong kho (ví dụ áo thun, áo khoác, quần, giày dép hay phụ kiện), bạn nhờ khách nhắn thêm 1-2 từ miêu tả (ví dụ: "tìm áo thun như ảnh" hoặc "tìm giày như ảnh"). TUYỆT ĐỐI không được tự ý bịa đặt ra sản phẩm khác như điện thoại hay máy tính bảng. Không trả về suggestedProductIds nào (để mảng rỗng []).`;
    } else {
      ragKnowledgeContext = `[KẾT QUẢ TÌM KIẾM TRONG KHO]:
Hiện tại trong hệ thống kho hàng KHÔNG TÌM THẤY bất kỳ sản phẩm nào liên quan đến "${intent.keywords.join(', ') || dto.message}".
YÊU CẦU ĐẶC BIỆT CHO BẠN: Bạn PHẢI nói thật và lịch sự rằng hiện tại sàn chưa có sản phẩm này. Tuyệt đối không được bịa ra sản phẩm không có thật. Không trả về suggestedProductIds nào (để mảng rỗng []).`;
    }

    const voucherBrief = promotions
      .map(
        (pr) =>
          `- Mã [${pr.code || 'VOUCHER'}]: Giảm ${pr.discountPercent}% (${pr.name})`,
      )
      .join('\n');

    const systemPrompt = `Bạn là Trợ lý Mua sắm AI (Shopping Concierge) cao cấp của sàn thương mại điện tử.
Phong cách trả lời: ${dto.style === 'humorous' ? 'Hài hước, hóm hỉnh, bắt trend giới trẻ nhưng vẫn trung thực' : dto.style === 'concise' ? 'Ngắn gọn, súc tích, đi thẳng vào vấn đề' : 'Thân thiện, nhiệt tình, tư vấn chân thành như bạn thân'}.

QUY TẮC RAG CỐT LÕI:
1. Dựa hoàn toàn vào dữ liệu thực tế được cung cấp bên dưới để trả lời khách hàng.
2. Nếu kho không có sản phẩm khách cần, HÃY NÓI THẬT. Không được bịa đặt hoặc giới thiệu các sản phẩm hoàn toàn không liên quan (ví dụ khách hỏi điện thoại thì không được đưa quần áo hay thiết bị đo lường vào).
3. Chỉ đưa vào "suggestedProductIds" các ID sản phẩm THỰC SỰ liên quan từ danh sách dưới đây.

${ragKnowledgeContext}

Danh sách Voucher khuyến mãi đang áp dụng:
${voucherBrief || 'Không có voucher'}

Hãy trả về JSON đúng định dạng:
{
  "reply": "string (câu trả lời tư vấn chi tiết cho khách bằng tiếng Việt)",
  "suggestedProductIds": [number],
  "suggestedVoucherCodes": ["MÃ1"]
}`;

    const conversationContext = dto.history
      ? dto.history
          .map((h) => `${h.role === 'user' ? 'Khách' : 'AI'}: ${h.content}`)
          .join('\n')
      : '';

    const userPrompt = `${conversationContext ? `Lịch sử chat:\n${conversationContext}\n---\n` : ''}${detectedProductInfo ? `[HÌNH ẢNH ĐƯỢC GỬI]: ${detectedProductInfo}\n` : ''}Khách hỏi: "${dto.message || 'Gợi ý sản phẩm phù hợp với hình ảnh tôi vừa gửi'}"`;

    // ─── BƯỚC 4: Query LLM (Groq / OpenAI) ───────────────────────────
    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let parsed = this.extractJson(text);

    if (!parsed) {
      if (matchedProducts.length > 0) {
        parsed = {
          reply: `Dạ chào bạn! Shop đã tìm thấy các sản phẩm phù hợp với nhu cầu của bạn dưới đây ạ:`,
          suggestedProductIds: matchedProducts.slice(0, 3).map((p) => p.id),
          suggestedVoucherCodes: promotions
            .slice(0, 2)
            .map((v) => v.code)
            .filter(Boolean),
        };
      } else if (relatedProducts.length > 0) {
        parsed = {
          reply: `Dạ chào bạn, rất tiếc hiện tại sàn chưa có dòng sản phẩm này ở mức giá dưới ${intent.maxPrice ? intent.maxPrice.toLocaleString('vi-VN') + 'đ' : 'yêu cầu'} ạ. Bạn có thể tham khảo một số mẫu ở phân khúc khác hoặc áp dụng thêm voucher để giảm giá nhé!`,
          suggestedProductIds: relatedProducts.slice(0, 3).map((p) => p.id),
          suggestedVoucherCodes: promotions
            .slice(0, 2)
            .map((v) => v.code)
            .filter(Boolean),
        };
      } else if (dto.imageBase64 || dto.imageName) {
        parsed = {
          reply: `Dạ mình đã nhận được hình ảnh bạn gửi! Để mình tìm kiếm chính xác nhất sản phẩm tương tự trong kho (như áo thun, quần, giày dép hay phụ kiện), bạn có thể nhắn thêm 1-2 từ miêu tả (ví dụ: "tìm áo thun như ảnh" hoặc "tìm giày tương tự") được không ạ? Mình sẽ lọc ngay các sản phẩm phù hợp và mã ưu đãi cho bạn nhé!`,
          suggestedProductIds: [],
          suggestedVoucherCodes: promotions
            .slice(0, 1)
            .map((v) => v.code)
            .filter(Boolean),
        };
      } else {
        parsed = {
          reply: `Dạ chào bạn, rất tiếc hiện tại sàn chưa có sản phẩm bạn đang tìm kiếm ạ. Bạn thử tham khảo các ngành hàng khác hoặc quay lại vào dịp tới nhé!`,
          suggestedProductIds: [],
          suggestedVoucherCodes: promotions
            .slice(0, 1)
            .map((v) => v.code)
            .filter(Boolean),
        };
      }
    }

    const availableProducts = [...matchedProducts, ...relatedProducts];
    let suggestedProducts = availableProducts
      .filter((p) => (parsed.suggestedProductIds || []).includes(p.id))
      .map((p) => {
        const sku = p.skus[0];
        let imgUrl: string | null = null;
        if (sku?.images && Array.isArray(sku.images) && sku.images.length > 0) {
          imgUrl = String(sku.images[0]);
        }
        return {
          id: p.id,
          name: p.translations[0]?.name || `Sản phẩm #${p.id}`,
          price: sku?.price || 0,
          image: imgUrl,
        };
      });

    // Fallback: nếu RAG tìm thấy sản phẩm trong kho nhưng LLM bỏ sót suggestedProductIds
    if (suggestedProducts.length === 0 && matchedProducts.length > 0) {
      suggestedProducts = matchedProducts.slice(0, 4).map((p) => {
        const sku = p.skus[0];
        let imgUrl: string | null = null;
        if (sku?.images && Array.isArray(sku.images) && sku.images.length > 0) {
          imgUrl = String(sku.images[0]);
        }
        return {
          id: p.id,
          name: p.translations[0]?.name || `Sản phẩm #${p.id}`,
          price: sku?.price || 0,
          image: imgUrl,
        };
      });
    } else if (suggestedProducts.length === 0 && relatedProducts.length > 0) {
      suggestedProducts = relatedProducts.slice(0, 3).map((p) => {
        const sku = p.skus[0];
        let imgUrl: string | null = null;
        if (sku?.images && Array.isArray(sku.images) && sku.images.length > 0) {
          imgUrl = String(sku.images[0]);
        }
        return {
          id: p.id,
          name: p.translations[0]?.name || `Sản phẩm #${p.id}`,
          price: sku?.price || 0,
          image: imgUrl,
        };
      });
    }

    const suggestedVouchers = promotions
      .filter(
        (pr) =>
          pr.code && (parsed.suggestedVoucherCodes || []).includes(pr.code),
      )
      .map((pr) => ({
        code: pr.code || '',
        discount: `${pr.discountPercent}%`,
        description: pr.name,
      }));

    const response: ShoppingAssistantResponseDto = {
      reply: parsed.reply,
      suggestedProducts,
      suggestedVouchers,
      modelUsed: model,
    };

    if (userId) {
      await this.aiLogRepo.create({
        userId,
        type: 'SHOPPING_CONCIERGE',
        input: dto as any,
        output: response as any,
        model,
      });
    }

    return response;
  }

  /**
   * 7. AI Thẩm định & Tối ưu giỏ hàng (Cart Optimizer)
   */
  async optimizeCart(
    userId: number,
    dto: OptimizeCartDto,
  ): Promise<OptimizeCartResponseDto> {
    const cartItems = await this.prisma.cartItem.findMany({
      where: {
        userId,
        ...(dto.cartItemIds && dto.cartItemIds.length > 0
          ? { id: { in: dto.cartItemIds } }
          : {}),
      },
      include: {
        sku: {
          include: {
            product: {
              include: {
                translations: { take: 1 },
              },
            },
          },
        },
      },
    });

    const promotions = await this.prisma.promotion.findMany({
      where: { isActive: true, deletedAt: null },
      take: 6,
    });

    const totalAmount = cartItems.reduce(
      (sum, item) => sum + item.sku.price * item.quantity,
      0,
    );

    const cartSummary = cartItems
      .map((c) => {
        const pName =
          c.sku.product.translations[0]?.name || `Sản phẩm #${c.sku.productId}`;
        return `- "${pName}" x ${c.quantity} (Đơn giá: ${c.sku.price.toLocaleString('vi-VN')}đ, Shop ID: ${c.sku.product.createdById})`;
      })
      .join('\n');

    const voucherSummary = promotions
      .map((p) => {
        return `- Mã [${p.code || 'VOUCHER'}]: Giảm ${p.discountPercent}% (${p.name})`;
      })
      .join('\n');

    const isRoast = dto.persona === 'roast_my_cart';

    const systemPrompt = `Bạn là Chuyên gia Tối ưu Hóa Chi Phí Mua Sắm kiêm Thẩm Định Giỏ Hàng e-commerce.
${isRoast ? 'CHẾ ĐỘ ROAST GIỎ HÀNG: Hãy nhận xét một cách hài hước, cà khịa nhẹ nhàng nhưng duyên dáng về những món đồ trong giỏ, sau đó vẫn chỉ ra cách tiết kiệm nhất!' : 'CHẾ ĐỘ THÔNG THÁI: Phân tích cẩn trọng, đưa ra mẹo gom đơn và áp voucher để người mua tiết kiệm tối đa.'}

Trả về JSON:
{
  "dealScore": number (0 đến 100, đánh giá giỏ hàng này đã tối ưu khuyến mãi chưa),
  "summary": "string (nhận xét tổng quan về giỏ hàng)",
  "savingsTips": ["string (mẹo tiết kiệm 1)", "string (mẹo tiết kiệm 2)"],
  "recommendedVoucherCodes": ["MÃ1", "MÃ2"],
  "roastComment": "string (nếu chế độ roast, câu cà khịa hài hước về giỏ hàng)"
}`;

    const userPrompt = `Tổng giá trị giỏ hàng: ${totalAmount.toLocaleString('vi-VN')}đ (${cartItems.length} mặt hàng).
Chi tiết giỏ hàng:
${cartSummary || 'Giỏ hàng trống'}

Danh sách Voucher khả dụng:
${voucherSummary || 'Không có voucher'}`;

    const { text, model } = await this.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let parsed = this.extractJson(text);

    if (!parsed) {
      parsed = {
        dealScore: 70,
        summary: `Giỏ hàng gồm ${cartItems.length} món với tổng giá trị ${totalAmount.toLocaleString('vi-VN')}đ. Bạn có thể áp dụng thêm voucher để giảm thêm chi phí.`,
        savingsTips: [
          'Nên gom các sản phẩm cùng một Shop để tiết kiệm chi phí vận chuyển.',
          'Kiểm tra các chương trình khuyến mãi đang diễn ra để áp dụng mã giảm giá tốt nhất.',
        ],
        recommendedVoucherCodes: promotions
          .slice(0, 2)
          .map((p) => p.code)
          .filter(Boolean),
        roastComment: isRoast
          ? 'Giỏ hàng này nhìn như bạn vừa lướt mạng lúc 2 giờ sáng vậy, có chắc là bạn thực sự cần hết đống này không đấy? 😉'
          : undefined,
      };
    }

    const recommendedVouchers = promotions
      .filter(
        (p) =>
          p.code && (parsed.recommendedVoucherCodes || []).includes(p.code),
      )
      .map((p) => ({
        code: p.code || '',
        title: p.name,
        discount: `Giảm ${p.discountPercent}%`,
        minOrder: 0,
      }));

    const response: OptimizeCartResponseDto = {
      dealScore: Math.min(100, Math.max(0, parsed.dealScore || 70)),
      summary: parsed.summary,
      savingsTips: parsed.savingsTips || [],
      recommendedVouchers,
      roastComment: parsed.roastComment,
      modelUsed: model,
    };

    await this.aiLogRepo.create({
      userId,
      type: 'OPTIMIZE_CART',
      input: dto as any,
      output: response as any,
      model,
    });

    return response;
  }
}
