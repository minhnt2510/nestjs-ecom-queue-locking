import { Injectable } from '@nestjs/common';
import { NotificationType } from '../../../generated/prisma/client.js';
import { NotificationRepository } from '../../shared/repositories/notification.repository.js';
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
   * Tạo thông báo cho shop (seller + nhân viên) và phát realtime.
   */
  async notifyShop(shopId: number, input: Omit<CreateNotificationInput, 'userId'>) {
    const notification = await this.notificationRepository.create({
      ...input,
      userId: shopId,
    });
    this.notificationGateway.emitToShop(shopId, notification);
    const count = await this.notificationRepository.countUnread(shopId);
    this.notificationGateway.emitUnreadCount(shopId, count);
    return notification;
  }
}
