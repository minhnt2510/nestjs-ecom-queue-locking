import { Injectable } from '@nestjs/common';
import {
  NotificationType,
  UserRole,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

export interface NotificationRow {
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
}

@Injectable()
export class NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: NotificationRow) {
    return this.prisma.notification.create({ data });
  }

  createMany(notifications: NotificationRow[]) {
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

  async roleOf(userId: number): Promise<UserRole> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return u?.role ?? 'BUYER';
  }

  async findUserIdsByRole(role: string): Promise<number[]> {
    const users = await this.prisma.user.findMany({
      select: { id: true },
      where:
        role === 'ALL'
          ? { status: 'ACTIVE' }
          : {
              role: role === 'USER' ? 'BUYER' : (role as UserRole),
              status: 'ACTIVE',
            },
    });
    return users.map((u) => u.id);
  }
}
