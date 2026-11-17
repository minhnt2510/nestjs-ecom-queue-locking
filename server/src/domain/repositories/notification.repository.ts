import { Injectable } from '@nestjs/common';
import { NotificationType } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    userId: number;
    type: NotificationType;
    title: string;
    message: string;
    referenceId?: number;
    referenceType?: string;
  }) {
    return this.prisma.notification.create({ data });
  }

  createMany(
    notifications: Array<{
      userId: number;
      type: NotificationType;
      title: string;
      message: string;
      referenceId?: number;
      referenceType?: string;
    }>,
  ) {
    return this.prisma.notification.createMany({ data: notifications });
  }

  async findByUserId(
    userId: number,
    page: number,
    limit: number,
    type?: NotificationType,
  ) {
    const where = { userId, ...(type ? { type } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { rows, total };
  }

  countUnread(userId: number) {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  markRead(id: number, userId: number) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  markAllRead(userId: number) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async findUserIdsByRole(role: string): Promise<number[]> {
    if (role === 'ALL') {
      const users = await this.prisma.user.findMany({
        select: { id: true },
        where: { deletedAt: null },
      });
      return users.map((u) => u.id);
    }
    const users = await this.prisma.user.findMany({
      select: { id: true },
      where: { role: { name: role }, status: 'ACTIVE', deletedAt: null },
    });
    return users.map((u) => u.id);
  }
}
