import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

const conversationScalarSelect = {
  id: true,
  buyerId: true,
  sellerId: true,
  lastMessageAt: true,
  createdAt: true,
} satisfies Prisma.ConversationSelect;

const participantSelect = {
  id: true,
  name: true,
  avatar: true,
  shop: { select: { name: true } },
} satisfies Prisma.UserSelect;

/** Seller cần thêm câu tự trả lời (Shop.autoReplyMessage) khi xử lý tin nhắn. */
const sellerChatSelect = {
  ...participantSelect,
  shop: { select: { name: true, autoReplyMessage: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class ConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUser(userId: number) {
    return this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: {
        buyer: { select: participantSelect },
        seller: { select: participantSelect },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                avatar: true,
                shop: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });
  }

  /** Đếm tin chưa đọc theo từng hội thoại của user. */
  async countUnreadGrouped(userId: number, conversationIds: number[]) {
    if (conversationIds.length === 0) return new Map<number, number>();
    const rows = await this.prisma.message.groupBy({
      by: ['conversationId'],
      where: {
        conversationId: { in: conversationIds },
        // Tin chưa đọc = tin người kia gửi cho mình
        senderId: { not: userId },
        readAt: null,
      },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.conversationId, r._count._all]));
  }

  async getOrCreate(buyerId: number, sellerId: number) {
    return this.prisma.conversation.upsert({
      where: { buyerId_sellerId: { buyerId, sellerId } },
      create: { buyerId, sellerId },
      update: {},
      select: {
        ...conversationScalarSelect,
        buyer: { select: participantSelect },
        seller: { select: participantSelect },
      },
    });
  }

  async findByIdForParticipant(id: number, userId: number) {
    return this.prisma.conversation.findFirst({
      where: { id, OR: [{ buyerId: userId }, { sellerId: userId }] },
      select: {
        ...conversationScalarSelect,
        buyer: { select: participantSelect },
        seller: { select: sellerChatSelect },
      },
    });
  }

  async messages(conversationId: number, page: number, limit: number) {
    const where: Prisma.MessageWhereInput = { conversationId };
    const [rows, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              avatar: true,
              shop: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.message.count({ where }),
    ]);
    return { rows, total };
  }

  async createMessage(data: Prisma.MessageUncheckedCreateInput) {
    return this.prisma.message.create({
      data,
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
            shop: { select: { name: true } },
          },
        },
      },
    });
  }

  async touchLastMessageAt(conversationId: number) {
    return this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });
  }

  async markRead(conversationId: number, userId: number) {
    return this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: new Date() },
    });
  }

  /** Tự trả lời: lưu câu trả lời vào Shop; tắt = null. */
  async updateAutoReply(
    userId: number,
    data: { autoReplyEnabled?: boolean; autoReplyMessage?: string | null },
  ) {
    const shop = await this.prisma.shop.findUnique({
      where: { sellerId: userId },
      select: { autoReplyMessage: true },
    });
    const enabled = data.autoReplyEnabled ?? shop?.autoReplyMessage != null;
    const message =
      data.autoReplyMessage !== undefined
        ? data.autoReplyMessage
        : (shop?.autoReplyMessage ?? null);
    const updated = await this.prisma.shop.update({
      where: { sellerId: userId },
      data: { autoReplyMessage: enabled ? message || '' : null },
      select: { autoReplyMessage: true },
    });
    return {
      autoReplyEnabled: updated.autoReplyMessage != null,
      autoReplyMessage: updated.autoReplyMessage,
    };
  }

  /** Seller hợp lệ (role SELLER, chưa xóa). */
  async findSellerById(sellerId: number) {
    return this.prisma.user.findFirst({
      where: { id: sellerId, role: 'SELLER', status: 'ACTIVE' },
      select: { id: true, name: true },
    });
  }

  async findProductOfSeller(productId: number, sellerId: number) {
    return this.prisma.product.findFirst({
      where: { id: productId, sellerId: sellerId, deletedAt: null },
      select: { id: true },
    });
  }

  /** Mã VOUCHER (không lọc active — service quyết định lỗi cụ thể). */
  async findVoucherByCode(code: string) {
    return this.prisma.promotion.findFirst({
      where: { code, type: 'VOUCHER' },
    });
  }
}
