import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import {
  RETURN_WINDOW_DAYS,
  SHOP_RESPONSE_HOURS,
} from '../../logistics/returns/returns.core.js';
import type { BuyerAssistantChatDto } from './dto/buyer-assistant.dto.js';
import {
  BUYER_TOOL_CATALOG,
  BUYER_TOOLS,
  extractOrderId,
  fallbackAnswer,
  ORDER_STATUS_LABEL,
  parseToolChoice,
  policyFacts,
  RETURN_STATUS_LABEL,
  routeByKeywords,
  type BuyerTool,
  type BuyerToolResult,
} from './buyer-assistant.core.js';
import { LlmClient } from '../core/llm.client.js';
import { ShoppingAssistantService } from '../core/shopping-assistant.service.js';

const ROUTER_PROMPT = [
  'Bạn là bộ định tuyến cho trợ lý mua sắm của người mua trên sàn thương mại điện tử Vendaria.',
  'Chọn đúng MỘT công cụ phù hợp nhất với câu hỏi cuối của khách:',
  ...BUYER_TOOLS.map((t) => `- ${t}: ${BUYER_TOOL_CATALOG[t]}`),
  'Nếu khách nhắc mã đơn, điền orderId là số; không có thì null.',
  'Chỉ trả về đúng một JSON, không giải thích: {"tool": "<tên công cụ>", "orderId": <số hoặc null>}',
].join('\n');

const ANSWER_PROMPT = [
  'Bạn là Trợ lý Vendaria, trợ lý chăm sóc khách hàng của sàn Vendaria. Trả lời bằng tiếng Việt, lịch sự, ngắn gọn: tối đa 4 câu hoặc 5 gạch đầu dòng, không chào hỏi rườm rà, không dùng emoji, không dùng markdown (**, #); gạch đầu dòng dùng ký tự •.',
  'CHỈ dùng thông tin trong trường "data". Không bịa trạng thái, số tiền hay chính sách. Tiền ghi dạng 1.250.000đ.',
  'Bạn chỉ đọc thông tin, không tự hủy đơn, trả hàng hay thanh toán giúp khách: hướng dẫn khách bấm vào trang tương ứng.',
].join('\n');

@Injectable()
export class BuyerAssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
    private readonly shopping: ShoppingAssistantService,
  ) {}

  async chat(userId: number, dto: BuyerAssistantChatDto) {
    const question = dto.message.trim();
    const history = (dto.history ?? []).slice(-6);

    // Có ảnh hoặc không có chữ: luôn là tìm sản phẩm (trợ lý mua sắm RAG sẵn có)
    let tool: BuyerTool = 'products';
    let orderId: number | null = extractOrderId(question);
    if (question && !dto.imageBase64 && !dto.imageName) {
      const transcript = [...history, { role: 'user', content: question }]
        .map(
          (m) =>
            `${m.role === 'user' ? 'Khách' : 'Trợ lý'}: ${m.content.slice(0, 300)}`,
        )
        .join('\n');
      const routed = await this.llm.complete(ROUTER_PROMPT, transcript);
      const choice = parseToolChoice(routed.text);
      tool = choice?.tool ?? routeByKeywords(question);
      orderId = orderId ?? choice?.orderId ?? null;
    }

    if (tool === 'products') {
      const res = await this.shopping.shoppingAssistant(userId, {
        message: dto.message,
        imageBase64: dto.imageBase64,
        imageName: dto.imageName,
        history,
        style: dto.style,
      });
      return { ...res, tool, links: [] };
    }

    const result = await this.runTool(userId, tool, orderId);
    const answered = await this.llm.complete(
      ANSWER_PROMPT,
      JSON.stringify({ question, tool, data: result.data }),
    );
    const usedAi = !!answered.text.trim();
    return {
      reply: usedAi ? answered.text.trim() : fallbackAnswer(result),
      suggestedProducts: [],
      suggestedVouchers: [],
      modelUsed: usedAi ? answered.model : 'rule-based',
      tool,
      links: result.links,
    };
  }

  private runTool(
    userId: number,
    tool: Exclude<BuyerTool, 'products'>,
    orderId: number | null,
  ): Promise<BuyerToolResult> | BuyerToolResult {
    switch (tool) {
      case 'my_orders':
        return this.myOrders(userId);
      case 'order_status':
        return this.orderStatus(userId, orderId);
      case 'my_returns':
        return this.myReturns(userId);
      case 'policy':
        return {
          tool,
          data: { facts: policyFacts(RETURN_WINDOW_DAYS, SHOP_RESPONSE_HOURS) },
          links: [{ label: 'Đơn hàng của tôi', to: '/orders' }],
        };
    }
  }

  private async myOrders(userId: number): Promise<BuyerToolResult> {
    const rows = await this.prisma.order.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        createdBy: { select: { shopName: true, name: true } },
        snapshots: { select: { productName: true }, take: 2 },
      },
    });
    const orders = rows.map((o) => ({
      id: o.id,
      status: o.status,
      statusLabel: ORDER_STATUS_LABEL[o.status] ?? o.status,
      total: o.totalAmount,
      shop: o.createdBy?.shopName ?? o.createdBy?.name ?? 'Shop',
      products: o.snapshots.map((s) => s.productName),
      createdAt: o.createdAt.toISOString().slice(0, 10),
    }));
    return {
      tool: 'my_orders',
      data: { orders },
      links: [
        { label: 'Xem tất cả đơn hàng', to: '/orders' },
        ...orders
          .slice(0, 3)
          .map((o) => ({ label: `Đơn #${o.id}`, to: `/orders/${o.id}` })),
      ],
    };
  }

  private async orderStatus(
    userId: number,
    orderId: number | null,
  ): Promise<BuyerToolResult> {
    if (!orderId)
      return {
        tool: 'order_status',
        data: { found: false, orderId: null },
        links: [{ label: 'Đơn hàng của tôi', to: '/orders' }],
      };
    // Lọc theo userId: không tra được đơn của người khác dù đoán đúng mã
    const o = await this.prisma.order.findFirst({
      where: { id: orderId, userId, deletedAt: null },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        paymentMethod: true,
        createdAt: true,
        createdBy: { select: { shopName: true, name: true } },
        snapshots: { select: { productName: true, quantity: true } },
        history: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { newStatus: true, createdAt: true },
        },
        shipment: { select: { trackingCode: true, status: true } },
      },
    });
    if (!o)
      return {
        tool: 'order_status',
        data: { found: false, orderId },
        links: [{ label: 'Đơn hàng của tôi', to: '/orders' }],
      };
    const last = o.history[0];
    return {
      tool: 'order_status',
      data: {
        found: true,
        id: o.id,
        status: o.status,
        statusLabel: ORDER_STATUS_LABEL[o.status] ?? o.status,
        total: o.totalAmount,
        paymentMethod: o.paymentMethod,
        shop: o.createdBy?.shopName ?? o.createdBy?.name ?? 'Shop',
        products: o.snapshots.map((s) => `${s.productName} x${s.quantity}`),
        trackingCode: o.shipment?.trackingCode ?? null,
        shipmentStatus: o.shipment?.status ?? null,
        lastUpdate: last
          ? `${ORDER_STATUS_LABEL[last.newStatus] ?? last.newStatus} lúc ${last.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`
          : null,
      },
      links: [{ label: `Xem đơn #${o.id}`, to: `/orders/${o.id}` }],
    };
  }

  private async myReturns(userId: number): Promise<BuyerToolResult> {
    const rows = await this.prisma.returnRequest.findMany({
      where: { buyerId: userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        orderId: true,
        status: true,
        refundAmount: true,
        deadlineAt: true,
        createdAt: true,
      },
    });
    const returns = rows.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      status: r.status,
      statusLabel: RETURN_STATUS_LABEL[r.status] ?? r.status,
      refundAmount: r.refundAmount,
      createdAt: r.createdAt.toISOString().slice(0, 10),
    }));
    return {
      tool: 'my_returns',
      data: { returns, returnWindowDays: RETURN_WINDOW_DAYS },
      links: returns.slice(0, 3).map((r) => ({
        label: `Trả hàng đơn #${r.orderId}`,
        to: `/returns/${r.id}`,
      })),
    };
  }
}
