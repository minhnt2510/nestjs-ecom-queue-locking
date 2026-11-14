import { Injectable } from '@nestjs/common';
import { NotificationType } from '../../../../generated/prisma/client.js';
import { NotificationRepository } from '../../../shared/repositories/notification.repository.js';
import { MailService } from '../../../shared/services/mail.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationGateway } from './notification.gateway.js';

export interface CreateNotificationInput {
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: number;
  referenceType?: string;
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly notificationRepository: NotificationRepository,
    private readonly notificationGateway: NotificationGateway,
    private readonly mailService: MailService,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(userId: number, page: number, limit: number, type?: string) {
    const safeType = type as NotificationType | undefined;
    const { rows, total } = await this.notificationRepository.findByUserId(
      userId,
      page,
      limit,
      safeType,
    );
    return { data: rows, total, page, limit };
  }

  async unreadCount(userId: number) {
    const count = await this.notificationRepository.countUnread(userId);
    return { count };
  }

  async markRead(id: number, userId: number) {
    await this.notificationRepository.markRead(id, userId);
    const count = await this.notificationRepository.countUnread(userId);
    this.notificationGateway.emitUnreadCount(userId, count);
    return { success: true };
  }

  async markAllRead(userId: number) {
    await this.notificationRepository.markAllRead(userId);
    this.notificationGateway.emitUnreadCount(userId, 0);
    return { success: true };
  }

  /**
   * Tạo thông báo cho 1 user và phát realtime.
   * Dùng cho các service khác inject NotificationService.
   */
  async notify(input: CreateNotificationInput) {
    const notification = await this.notificationRepository.create(input);
    this.notificationGateway.emitToUser(input.userId, notification);
    const count = await this.notificationRepository.countUnread(input.userId);
    this.notificationGateway.emitUnreadCount(input.userId, count);
    return notification;
  }

  /**
   * UC36: báo biến động số dư ví cho shop — thông báo trong ứng dụng (WebSocket) + email tới chủ shop.
   * Gọi SAU khi transaction ghi ví đã commit. Lỗi gửi email chỉ ghi log, không ảnh hưởng nghiệp vụ.
   */
  async notifyWalletChange(
    sellerId: number,
    input: {
      title: string;
      message: string;
      referenceId?: number;
      referenceType?: string;
    },
    money: { amount: number; balanceAfter?: number | null },
  ) {
    await this.notifyShop(sellerId, { type: 'WALLET', ...input });
    try {
      const seller = await this.prisma.user.findUnique({
        where: { id: sellerId },
        select: { email: true, name: true, shopName: true },
      });
      if (seller?.email) {
        await this.mailService.sendWalletChangeEmail(seller.email, {
          name: seller.shopName || seller.name,
          title: input.title,
          message: input.message,
          amount: money.amount,
          balanceAfter: money.balanceAfter,
        });
      }
    } catch {
      // Email chỉ là kênh phụ; thông báo trong ứng dụng đã gửi.
    }
  }

  /** UC14: đẩy tín hiệu "đơn vừa cập nhật" (không lưu thông báo) cho người mua và shop của đơn. */
  pushOrderUpdated(
    target: { userId?: number | null; shopId?: number | null },
    payload: { orderId: number; status?: string; shipmentStatus?: string },
  ) {
    this.notificationGateway.emitOrderUpdated(target, {
      ...payload,
      at: new Date().toISOString(),
    });
  }

  /**
   * Tạo thông báo cho shop (seller + nhân viên) và phát realtime.
   */
  async notifyShop(
    shopId: number,
    input: Omit<CreateNotificationInput, 'userId'>,
  ) {
    const notification = await this.notificationRepository.create({
      ...input,
      userId: shopId,
    });
    this.notificationGateway.emitToShop(shopId, notification);
    const count = await this.notificationRepository.countUnread(shopId);
    this.notificationGateway.emitUnreadCount(shopId, count);
    return notification;
  }
  async broadcast(
    role: string,
    title: string,
    message: string,
    reference?: { referenceId: number; referenceType: string },
  ) {
    const userIds = await this.notificationRepository.findUserIdsByRole(role);
    if (userIds.length === 0) return { success: true };

    // Batch create in DB
    const notifications = userIds.map((userId) => ({
      userId,
      type: 'SYSTEM' as const,
      title,
      message,
      ...reference,
    }));
    await this.notificationRepository.createMany(notifications);

    // Emit to all affected users
    for (const userId of userIds) {
      this.notificationGateway.emitToUser(userId, {
        type: 'SYSTEM',
        title,
        message,
        referenceId: reference?.referenceId ?? null,
        referenceType: reference?.referenceType ?? null,
      });
      // To get unread count accurately after batch insert without 1000s of queries,
      // we can just emit an invalidation or rely on the frontend invalidating on 'SYSTEM'.
    }
    return { success: true, count: userIds.length };
  }
}
