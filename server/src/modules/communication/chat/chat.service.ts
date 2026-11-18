import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ROLES } from '../../../common/constants/role.constants.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { MessageService } from '../../../core/messages/messages.js';
import { ConversationRepository } from '../../../domain/repositories/conversation.repository.js';
import { ChatGateway } from './chat.gateway.js';
import {
  CreateConversationDto,
  CreateMessageDto,
  UpdateChatSettingsDto,
} from './dto/chat.dto.js';

type Attachment = {
  imageUrl?: string | null;
  voucherCode?: string | null;
  productId?: number | null;
};

/** Hồ sơ người tham gia: thêm shopName phẳng cho giao diện. */
function shapeUser<U extends { shop?: { name: string } | null }>(u: U) {
  return { ...u, shopName: u.shop?.name ?? null };
}

/** Tin nhắn trả ra API: tách `attachment` (Json) thành imageUrl / voucherCode / productId. */
function shapeMessage<
  M extends {
    attachment: unknown;
    sender?: { shop?: { name: string } | null } | null;
  },
>(m: M) {
  const a = (m.attachment ?? {}) as Attachment;
  return {
    ...m,
    imageUrl: a.imageUrl ?? null,
    voucherCode: a.voucherCode ?? null,
    productId: a.productId ?? null,
    ...(m.sender ? { sender: shapeUser(m.sender) } : {}),
  };
}

@Injectable()
export class ChatService {
  constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly chatGateway: ChatGateway,
    private readonly messageService: MessageService,
  ) {}

  async findAll(user: AuthUser) {
    const rows = await this.conversationRepository.findByUser(user.shopId);
    const unreadMap = await this.conversationRepository.countUnreadGrouped(
      user.shopId,
      rows.map((r) => r.id),
    );
    return rows.map((row) => {
      const { messages, ...rest } = row;
      return {
        ...rest,
        buyer: shapeUser(rest.buyer),
        seller: shapeUser(rest.seller),
        lastMessage: messages[0] ? shapeMessage(messages[0]) : null,
        unreadCount: unreadMap.get(row.id) ?? 0,
      };
    });
  }

  async getConversation(id: number, user: AuthUser) {
    const conversation =
      await this.conversationRepository.findByIdForParticipant(id, user.shopId);
    if (!conversation) {
      throw new NotFoundException(
        this.messageService.t('conversationNotFound'),
      );
    }
    const unreadMap = await this.conversationRepository.countUnreadGrouped(
      user.shopId,
      [id],
    );
    return this.shapeConversation(conversation, unreadMap.get(id) ?? 0);
  }

  async create(dto: CreateConversationDto, user: AuthUser) {
    const seller = await this.conversationRepository.findSellerById(
      dto.sellerId,
    );
    if (!seller) {
      throw new NotFoundException(this.messageService.t('sellerNotFound'));
    }
    if (dto.productId) {
      const product = await this.conversationRepository.findProductOfSeller(
        dto.productId,
        dto.sellerId,
      );
      if (!product) {
        throw new BadRequestException(
          this.messageService.t('productNotOfSeller'),
        );
      }
    }
    const conversation = await this.conversationRepository.getOrCreate(
      user.shopId,
      dto.sellerId,
    );
    this.chatGateway.emitConversation(
      conversation.id,
      conversation.buyerId,
      conversation.sellerId,
    );
    return this.shapeConversation(conversation, 0);
  }

  async messages(id: number, page: number, limit: number, user: AuthUser) {
    const conversation =
      await this.conversationRepository.findByIdForParticipant(id, user.shopId);
    if (!conversation) {
      throw new NotFoundException(
        this.messageService.t('conversationNotFound'),
      );
    }
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const { rows, total } = await this.conversationRepository.messages(
      id,
      safePage,
      safeLimit,
    );
    rows.reverse(); // desc → asc để UI hiển thị từ trên xuống
    return {
      data: rows.map(shapeMessage),
      total,
      page: safePage,
      limit: safeLimit,
    };
  }

  async sendMessage(id: number, dto: CreateMessageDto, user: AuthUser) {
    const conversation =
      await this.conversationRepository.findByIdForParticipant(id, user.shopId);
    if (!conversation) {
      throw new NotFoundException(
        this.messageService.t('conversationNotFound'),
      );
    }
    const isSeller = user.shopId === conversation.sellerId;
    const content = dto.content ?? '';

    // Voucher: chỉ seller của hội thoại được gửi mã của shop mình
    let voucherCode: string | null = null;
    if (dto.voucherCode) {
      if (!isSeller) {
        throw new ForbiddenException(this.messageService.t('permissionDenied'));
      }
      voucherCode = dto.voucherCode.toUpperCase();
      const promo =
        await this.conversationRepository.findVoucherByCode(voucherCode);
      if (!promo) {
        throw new NotFoundException(this.messageService.t('voucherNotFound'));
      }
      if (promo.sellerId !== conversation.sellerId) {
        throw new ForbiddenException(this.messageService.t('voucherNotYours'));
      }
      const now = new Date();
      const inWindow =
        (!promo.startAt || promo.startAt <= now) &&
        (!promo.endAt || promo.endAt >= now);
      if (!promo.isActive || !inWindow) {
        throw new BadRequestException(this.messageService.t('voucherExpired'));
      }
    }

    // Lời mời đặt hàng: sản phẩm phải thuộc seller của hội thoại
    if (dto.productId) {
      const product = await this.conversationRepository.findProductOfSeller(
        dto.productId,
        conversation.sellerId,
      );
      if (!product) {
        throw new BadRequestException(
          this.messageService.t('productNotOfSeller'),
        );
      }
    }

    if (!content && !dto.imageUrl && !voucherCode && !dto.productId) {
      throw new BadRequestException(this.messageService.t('messageEmpty'));
    }

    const attachment: Attachment = {
      ...(dto.imageUrl ? { imageUrl: dto.imageUrl } : {}),
      ...(voucherCode ? { voucherCode } : {}),
      ...(dto.productId ? { productId: dto.productId } : {}),
    };
    const message = shapeMessage(
      await this.conversationRepository.createMessage({
        conversationId: id,
        senderId: user.shopId,
        content,
        attachment: Object.keys(attachment).length ? attachment : undefined,
      }),
    );
    await this.conversationRepository.touchLastMessageAt(id);
    this.chatGateway.emitMessage(
      id,
      message,
      conversation.buyerId,
      conversation.sellerId,
    );
    this.chatGateway.emitConversation(
      id,
      conversation.buyerId,
      conversation.sellerId,
    );

    // Auto-reply: người mua nhắn → seller bật tự động trả lời
    const autoReply = conversation.seller.shop?.autoReplyMessage;
    if (!isSeller && autoReply) {
      const reply = shapeMessage(
        await this.conversationRepository.createMessage({
          conversationId: id,
          senderId: conversation.sellerId,
          content: autoReply,
        }),
      );
      await this.conversationRepository.touchLastMessageAt(id);
      this.chatGateway.emitMessage(
        id,
        reply,
        conversation.buyerId,
        conversation.sellerId,
      );
      this.chatGateway.emitConversation(
        id,
        conversation.buyerId,
        conversation.sellerId,
      );
    }

    return message;
  }

  async markRead(id: number, user: AuthUser) {
    const conversation =
      await this.conversationRepository.findByIdForParticipant(id, user.shopId);
    if (!conversation) {
      throw new NotFoundException(
        this.messageService.t('conversationNotFound'),
      );
    }
    await this.conversationRepository.markRead(id, user.shopId);
    this.chatGateway.emitRead(
      id,
      user.shopId,
      conversation.buyerId,
      conversation.sellerId,
    );
  }

  async updateSettings(dto: UpdateChatSettingsDto, user: AuthUser) {
    if (user.roleName !== ROLES.SELLER && user.roleName !== ROLES.ADMIN) {
      throw new ForbiddenException(this.messageService.t('permissionDenied'));
    }
    const data: {
      autoReplyEnabled?: boolean;
      autoReplyMessage?: string | null;
    } = {};
    if (dto.autoReplyEnabled !== undefined)
      data.autoReplyEnabled = dto.autoReplyEnabled;
    if (dto.autoReplyMessage !== undefined) {
      data.autoReplyMessage = dto.autoReplyMessage.trim() || null;
    }
    return this.conversationRepository.updateAutoReply(user.shopId, data);
  }

  private shapeConversation(
    conversation: NonNullable<
      Awaited<ReturnType<ConversationRepository['getOrCreate']>>
    > & {
      seller: {
        shop?: { name: string; autoReplyMessage?: string | null } | null;
      };
    },
    unreadCount: number,
  ) {
    const auto = conversation.seller.shop?.autoReplyMessage;
    return {
      ...conversation,
      buyer: shapeUser(conversation.buyer),
      seller: {
        ...shapeUser(conversation.seller),
        autoReplyEnabled: auto != null,
        autoReplyMessage: auto ?? null,
      },
      unreadCount,
    };
  }
}
