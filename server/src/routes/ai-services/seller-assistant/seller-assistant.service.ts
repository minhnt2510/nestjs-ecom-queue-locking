import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { LlmClient } from '../ai/llm.client.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AssistantChatDto } from './dto/seller-assistant.dto.js';
import {
  buildSuggestions,
  fallbackAnswer,
  parseDays,
  parseToolChoice,
  routeByKeywords,
  SAMPLE_QUESTIONS,
  SELLER_TOOLS,
  TOOL_CATALOG,
  type SellerTool,
  type ToolResult,
} from './seller-assistant.core.js';
import { SellerShopDataService } from './seller-shop-data.service.js';
import { DAY } from './seller-assistant.types.js';
/** Nhận định AI trên dashboard được dùng lại trong khoảng này để không gọi AI mỗi lần tải trang */
const DIGEST_TTL_MS = 30 * 60_000;

const ROUTER_PROMPT = [
  'Bạn là bộ định tuyến cho trợ lý của người bán trên sàn thương mại điện tử Vendaria.',
  'Chọn đúng MỘT công cụ tra cứu phù hợp nhất với câu hỏi cuối của người bán:',
  ...SELLER_TOOLS.map((t) => `- ${t}: ${TOOL_CATALOG[t]}`),
  'Nếu câu hỏi có nói kỳ thời gian, đổi ra số ngày (tối đa 90); không nói thì days là null.',
  'Chỉ trả về đúng một JSON, không giải thích: {"tool": "<tên công cụ>", "days": <số hoặc null>}',
].join('\n');

const ANSWER_PROMPT = [
  'Bạn là trợ lý phân tích dữ liệu cho người bán trên sàn Vendaria. Trả lời bằng tiếng Việt, ngắn gọn (tối đa 6 câu hoặc 6 gạch đầu dòng).',
  'CHỈ dùng số liệu trong trường "data". Không bịa số, không suy đoán điều không có trong dữ liệu. Tiền ghi dạng 1.250.000đ.',
  'Nếu dữ liệu cho thấy việc cần làm, nêu việc nên làm trước. Không hứa thực hiện thao tác: bạn chỉ đọc dữ liệu, người bán tự thao tác ở trang tương ứng.',
  'Nếu câu hỏi nằm ngoài phạm vi dữ liệu shop (doanh thu, đơn, sản phẩm, tồn kho, trả hàng, tài chính), nói rõ bạn chỉ hỗ trợ các chủ đề này.',
].join('\n');

const DIGEST_PROMPT = [
  'Bạn là trợ lý vận hành cho người bán trên sàn Vendaria. Dựa trên danh sách gợi ý đã được hệ thống tính sẵn,',
  'viết một nhận định 2–3 câu bằng tiếng Việt: việc nào làm trước và vì sao. Chỉ dùng thông tin được cung cấp, không thêm số liệu mới.',
].join(' ');

@Injectable()
export class SellerAssistantService implements OnModuleInit {
  private readonly logger = new Logger(SellerAssistantService.name);
  private readonly digestCache = new Map<
    number,
    { at: number; summary: string; model: string; key: string }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
    private readonly notifications: NotificationService,
    private readonly jobs: JobRunnerService,
    private readonly data: SellerShopDataService,
  ) {}

  onModuleInit() {
    // Mỗi ngày một lần: shop có việc gấp (mức HIGH) nhận một thông báo tổng hợp. Chỉ dùng luật, không gọi AI.
    this.jobs.registerRecurring('seller-assistant:daily-digest', DAY, () =>
      this.notifyDailyDigest(),
    );
  }

  // ───────────────────────── Hội thoại ─────────────────────────

  async chat(shopId: number, dto: AssistantChatDto) {
    const history = dto.messages.slice(-8);
    const question =
      [...history]
        .reverse()
        .find((m) => m.role === 'user')
        ?.content.trim() ?? '';
    const transcript = history
      .map((m) => `${m.role === 'user' ? 'Người bán' : 'Trợ lý'}: ${m.content}`)
      .join('\n');

    const routed = await this.llm.complete(ROUTER_PROMPT, transcript);
    const choice = parseToolChoice(routed.text);
    const tool: SellerTool = choice?.tool ?? routeByKeywords(question);
    const days = choice?.days ?? parseDays(question);
    const result = await this.runTool(shopId, tool, days);

    const answered = await this.llm.complete(
      ANSWER_PROMPT,
      JSON.stringify({
        conversation: transcript,
        question,
        tool,
        days,
        data: result.data,
      }),
    );
    const usedAi = !!answered.text.trim();
    return {
      reply: usedAi ? answered.text.trim() : fallbackAnswer(result),
      tool,
      days,
      links: result.links,
      usedAi,
      model: usedAi ? answered.model : 'rule-based',
    };
  }

  samples() {
    return { questions: SAMPLE_QUESTIONS };
  }

  private async runTool(
    shopId: number,
    tool: SellerTool,
    days: number,
  ): Promise<ToolResult> {
    switch (tool) {
      case 'overview':
        return this.data.overview(shopId, days);
      case 'orders_attention':
        return this.data.ordersAttention(shopId, days);
      case 'top_products':
        return this.data.topProducts(shopId, days);
      case 'inventory':
        return this.data.inventory(shopId, days);
      case 'returns':
        return this.data.returns(shopId, days);
      case 'finance':
        return this.data.financeTool(shopId, days);
    }
  }

  // ───────────────────────── Gợi ý chủ động ─────────────────────────

  /** Thẻ "Gợi ý hôm nay" trên trang chủ người bán: gợi ý theo luật + một nhận định ngắn do AI viết. */
  async digest(shopId: number) {
    const suggestions = buildSuggestions(
      await this.data.suggestionInput(shopId),
    );
    if (!suggestions.length) {
      return {
        suggestions,
        summary:
          'Hiện chưa có việc gì cần ưu tiên: đơn hàng, tồn kho và trả hàng đều trong ngưỡng an toàn.',
        model: 'rule-based',
        generatedAt: new Date().toISOString(),
      };
    }
    const key = suggestions.map((s) => `${s.key}:${s.title}`).join('|');
    const cached = this.digestCache.get(shopId);
    if (
      cached &&
      cached.key === key &&
      Date.now() - cached.at < DIGEST_TTL_MS
    ) {
      return {
        suggestions,
        summary: cached.summary,
        model: cached.model,
        generatedAt: new Date(cached.at).toISOString(),
      };
    }
    const res = await this.llm.complete(
      DIGEST_PROMPT,
      JSON.stringify(
        suggestions.map(({ level, title, detail }) => ({
          level,
          title,
          detail,
        })),
      ),
    );
    const summary =
      res.text.trim() ||
      `Ưu tiên trước: ${suggestions[0].title.toLowerCase()}.`;
    const model = res.text.trim() ? res.model : 'rule-based';
    this.digestCache.set(shopId, { at: Date.now(), summary, model, key });
    return {
      suggestions,
      summary,
      model,
      generatedAt: new Date().toISOString(),
    };
  }

  async notifyDailyDigest() {
    const shops = await this.prisma.user.findMany({
      where: {
        role: { name: 'SELLER' },
        status: 'ACTIVE',
        deletedAt: null,
        parentSellerId: null,
      },
      select: { id: true },
      take: 2000,
    });
    let sent = 0;
    for (const shop of shops) {
      try {
        const urgent = buildSuggestions(
          await this.data.suggestionInput(shop.id),
        ).filter((s) => s.level === 'HIGH');
        if (!urgent.length) continue;
        await this.notifications.notifyShop(shop.id, {
          type: 'SYSTEM',
          title: 'Trợ lý: việc cần ưu tiên hôm nay',
          message: urgent.map((s) => s.title).join(' · '),
        });
        sent++;
      } catch (e) {
        this.logger.warn(
          `Gợi ý hằng ngày shop #${shop.id} lỗi: ${(e as Error).message}`,
        );
      }
    }
    if (sent) this.logger.log(`Đã gửi gợi ý hằng ngày cho ${sent} shop`);
  }
}
