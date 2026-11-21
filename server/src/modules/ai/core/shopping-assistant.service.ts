import type { Prisma } from '../../../../generated/prisma/client.js';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import {
  ShoppingAssistantDto,
  ShoppingAssistantResponseDto,
} from './dto/ai.dto.js';
import { mergeIntent } from './shopping-intent.js';
import { LlmClient } from './llm.client.js';
import { SearchIntentService } from './search-intent.service.js';

/** Trợ lý mua sắm: hiểu câu hỏi, tìm sản phẩm phù hợp và trả lời người mua. */
/** Mức giảm của voucher để hiển thị: "10%" hoặc "30.000đ". */
const discountText = (p: {
  discountType: string | null;
  discountValue: number | null;
}) =>
  p.discountType === 'AMOUNT'
    ? `${(p.discountValue ?? 0).toLocaleString('vi-VN')}đ`
    : `${p.discountValue ?? 0}%`;

@Injectable()
export class ShoppingAssistantService {
  private readonly logger = new Logger(ShoppingAssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
    private readonly searchIntent: SearchIntentService,
  ) {}

  /**
   * 6. AI Shopping Concierge (RAG-POWERED): Trợ lý mua sắm thông minh với RAG tìm kiếm thực tế
   */
  async shoppingAssistant(
    userId: number | null,
    dto: ShoppingAssistantDto,
  ): Promise<ShoppingAssistantResponseDto> {
    // ─── BƯỚC 1: RAG Intent & Image Recognition ──────────────────────
    const intent = this.searchIntent.extractSearchIntent(dto.message);
    // Câu hỏi không có tên mặt hàng quen thuộc: nhờ AI hiểu ý thành từ khóa + danh mục thật (lỗi thì giữ cách cũ)
    let aiCategories: string[] = [];
    if (dto.message?.trim() && !intent.matchedKnown) {
      const understood = await this.searchIntent
        .understandShoppingQuery(dto.message, dto.history)
        .catch((err: unknown) => {
          this.logger.warn(
            `Không hiểu được câu hỏi mua sắm bằng AI: ${err instanceof Error ? err.message : String(err)}`,
          );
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
        const vision = await this.llm.queryLlm(
          'Bạn hỗ trợ tìm kiếm sản phẩm. Nếu có ảnh, chỉ mô tả chi tiết nhìn thấy. Nếu chỉ có tên file, không tuyên bố đã nhìn ảnh. Trả về JSON theo yêu cầu.',
          visionPrompt,
          dto.engine,
          dto.imageBase64,
        );
        const visionText = vision.text;

        const visionParsed = this.llm.extractJson(visionText);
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
    const priceCondition: Prisma.IntFilter = {};
    if (intent.minPrice) priceCondition.gte = intent.minPrice;
    if (intent.maxPrice) priceCondition.lte = intent.maxPrice;

    // Tầng 1: Ưu tiên tuyệt đối tìm theo TÊN sản phẩm và DANH MỤC sản phẩm
    const primaryConditions: Prisma.ProductWhereInput[] = [];
    for (const kw of refinedKeywords) {
      primaryConditions.push(
        { name: { contains: kw, mode: 'insensitive' } },
        {
          categoryIds: {
            hasSome: await this.categoryIdsByName(kw, 'contains'),
          },
        },
      );
    }

    for (const name of aiCategories) {
      primaryConditions.push({
        categoryIds: { hasSome: await this.categoryIdsByName(name, 'equals') },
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
        skus: {
          orderBy: { id: 'asc' },
          where: { deletedAt: null },
          select: { price: true, image: true, stock: true },
          take: 1,
        },
      },
      take: 30,
      orderBy: { createdAt: 'desc' },
    });
    // Xếp sản phẩm khớp nhiều từ khóa trong tên lên trước, giữ 8 kết quả tốt nhất
    const hits = (name: string) => {
      const n = name.toLowerCase();
      return refinedKeywords.filter((k) => n.includes(k.toLowerCase())).length;
    };
    matchedProducts = matchedProducts
      .map((p, i) => ({ p, i, h: hits(p.name) }))
      .sort((a, b) => b.h - a.h || a.i - b.i)
      .slice(0, 8)
      .map((x) => x.p);

    // Tầng 2: Nếu không tìm thấy theo tên & danh mục, mới mở rộng sang mô tả (với từ khóa >= 4 ký tự)
    if (matchedProducts.length === 0 && refinedKeywords.length > 0) {
      const descConditions: Prisma.ProductWhereInput[] = [];
      for (const kw of refinedKeywords) {
        if (kw.length >= 4) {
          descConditions.push({
            description: { contains: kw, mode: 'insensitive' },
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
            skus: {
              orderBy: { id: 'asc' },
              where: { deletedAt: null },
              select: { price: true, image: true, stock: true },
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
          skus: {
            orderBy: { id: 'asc' },
            where: { deletedAt: null },
            select: { price: true, image: true, stock: true },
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
        type: 'VOUCHER',
        code: { not: null },
        OR: [{ endAt: null }, { endAt: { gt: new Date() } }],
      },
      select: {
        code: true,
        name: true,
        discountType: true,
        discountValue: true,
      },
      take: 5,
    });

    // ─── BƯỚC 3: Context Building for LLM ────────────────────────────
    let ragKnowledgeContext = '';

    if (matchedProducts.length > 0) {
      const itemsList = matchedProducts
        .map((p) => {
          const sku = p.skus[0];
          const pName = p.name || `Sản phẩm #${p.id}`;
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
          const pName = p.name || `Sản phẩm #${p.id}`;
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
          `- Mã [${pr.code || 'VOUCHER'}]: Giảm ${discountText(pr)} (${pr.name})`,
      )
      .join('\n');

    // Mặc định trả lời ngắn gọn: thẻ sản phẩm hiển thị bên dưới câu trả lời đã có ảnh, giá, tồn kho.
    const conciseStyle =
      'Ngắn gọn, đi thẳng vào câu hỏi: tối đa 4 câu, không chào hỏi rườm rà, không dùng emoji, không dùng định dạng markdown (**, #). Khi gợi ý sản phẩm: tối đa 3 mẫu, mỗi mẫu một dòng "Tên – giá – một lý do ngắn", không kể thêm thông số hay tồn kho.';
    const systemPrompt = `Bạn là Trợ lý Vendaria, trợ lý mua sắm của sàn thương mại điện tử Vendaria.
Phong cách trả lời: ${dto.style === 'humorous' ? 'Hài hước, hóm hỉnh nhưng vẫn trung thực và ngắn gọn (tối đa 5 câu)' : dto.style === 'helpful' ? 'Thân thiện, tư vấn chân thành, tối đa 6 câu' : conciseStyle}.

QUY TẮC RAG CỐT LÕI:
1. Dựa hoàn toàn vào dữ liệu thực tế được cung cấp bên dưới để trả lời khách hàng.
2. Nếu kho không có sản phẩm khách cần, HÃY NÓI THẬT. Không được bịa đặt hoặc giới thiệu các sản phẩm hoàn toàn không liên quan (ví dụ khách hỏi điện thoại thì không được đưa quần áo hay thiết bị đo lường vào).
3. Chỉ đưa vào "suggestedProductIds" các ID sản phẩm THỰC SỰ liên quan từ danh sách dưới đây.
4. Dữ liệu sản phẩm chỉ có tên, giá và tồn kho. KHÔNG tự nêu thông số kỹ thuật (thời lượng pin, dung lượng, công suất, chất liệu...) theo hiểu biết riêng, vì có thể khác mô tả của shop; khách hỏi thông số thì mời mở trang chi tiết sản phẩm.

${ragKnowledgeContext}

Danh sách Voucher khuyến mãi đang áp dụng:
${voucherBrief || 'Không có voucher'}

Hãy trả về JSON đúng định dạng:
{
  "reply": "string (câu trả lời cho khách bằng tiếng Việt, đúng phong cách ở trên)",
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
    const { text, model } = await this.llm.queryLlm(
      systemPrompt,
      userPrompt,
      dto.engine,
    );
    let parsed = this.llm.extractJson(text);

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
        const imgUrl = sku?.image ?? null;
        return {
          id: p.id,
          name: p.name || `Sản phẩm #${p.id}`,
          price: sku?.price || 0,
          image: imgUrl,
        };
      });

    // Fallback: nếu RAG tìm thấy sản phẩm trong kho nhưng LLM bỏ sót suggestedProductIds
    if (suggestedProducts.length === 0 && matchedProducts.length > 0) {
      suggestedProducts = matchedProducts.slice(0, 4).map((p) => {
        const sku = p.skus[0];
        const imgUrl = sku?.image ?? null;
        return {
          id: p.id,
          name: p.name || `Sản phẩm #${p.id}`,
          price: sku?.price || 0,
          image: imgUrl,
        };
      });
    } else if (suggestedProducts.length === 0 && relatedProducts.length > 0) {
      suggestedProducts = relatedProducts.slice(0, 3).map((p) => {
        const sku = p.skus[0];
        const imgUrl = sku?.image ?? null;
        return {
          id: p.id,
          name: p.name || `Sản phẩm #${p.id}`,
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
        discount: discountText(pr),
        description: pr.name,
      }));

    const response: ShoppingAssistantResponseDto = {
      reply: parsed.reply,
      suggestedProducts,
      suggestedVouchers,
      modelUsed: model,
    };

    return response;
  }

  /** Id các danh mục có tên khớp (chứa hoặc bằng) chuỗi, không phân biệt hoa thường. */
  private async categoryIdsByName(name: string, mode: 'contains' | 'equals') {
    const rows = await this.prisma.category.findMany({
      where: { name: { [mode]: name.trim(), mode: 'insensitive' } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
}
