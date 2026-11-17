import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

const conversationScalarSelect = {
  id: true,
  buyerId: true,
  sellerId: true,
  productId: true,
  lastMessageAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ConversationSelect;

const participantSelect = {
  id: true,
  name: true,
  avatar: true,
  shopName: true,
} satisfies Prisma.UserSelect;

/** Seller cần thêm auto-reply config khi xử lý tin nhắn. */
const sellerChatSelect = {
  ...participantSelect,
  autoReplyEnabled: true,
  autoReplyMessage: true,
} satisfies Prisma.UserSelect;

const productContextSelect = {
  id: true,
  sku: true,
  translations: {
    where: { deletedAt: null },
    select: { name: true, language: { select: { code: true } } },
  },
  skus: {
    orderBy: { id: 'asc' },
    where: { deletedAt: null },
    take: 1,
    select: { images: true },
  },
} satisfies Prisma.ProductSelect;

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
            fromUser: {
              select: { id: true, name: true, avatar: true, shopName: true },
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
        toUserId: userId,
        readAt: null,
      },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.conversationId, r._count._all]));
  }

  async getOrCreate(
    buyerId: number,
    sellerId: number,
    productId: number | null,
  ) {
    return this.prisma.conversation.upsert({
      where: { buyerId_sellerId: { buyerId, sellerId } },
      create: { buyerId, sellerId, productId },
      update: {},
      select: {
        ...conversationScalarSelect,
        buyer: { select: participantSelect },
        seller: { select: participantSelect },
        product: { select: productContextSelect },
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
        product: { select: productContextSelect },
      },
    });
  }

  async messages(conversationId: number, page: number, limit: number) {
    const where: Prisma.MessageWhereInput = { conversationId };
    const [rows, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        include: {
          fromUser: {
            select: { id: true, name: true, avatar: true, shopName: true },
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
        fromUser: {
          select: { id: true, name: true, avatar: true, shopName: true },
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
      where: { conversationId, toUserId: userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async updateAutoReply(
    userId: number,
    data: { autoReplyEnabled?: boolean; autoReplyMessage?: string | null },
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: {
        autoReplyEnabled: true,
        autoReplyMessage: true,
      },
    });
  }

  /** Seller hợp lệ (role SELLER, chưa xóa). */
  async findSellerById(sellerId: number) {
    return this.prisma.user.findFirst({
      where: { id: sellerId, roleId: 2, deletedAt: null },
      select: { id: true, name: true },
    });
  }

  async findProductOfSeller(productId: number, sellerId: number) {
    return this.prisma.product.findFirst({
      where: { id: productId, createdById: sellerId, deletedAt: null },
      select: { id: true },
    });
  }

  /** Mã VOUCHER (không lọc active — service quyết định lỗi cụ thể). */
  async findVoucherByCode(code: string) {
    return this.prisma.promotion.findFirst({
      where: { code, type: 'VOUCHER', deletedAt: null },
    });
  }
}
