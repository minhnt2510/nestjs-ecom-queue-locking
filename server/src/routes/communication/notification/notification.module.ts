import { Module, OnModuleInit } from '@nestjs/common';
import { DomainEventsService } from '../../../shared/events/domain-events.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationController } from './notification.controller.js';
import { NotificationGateway } from './notification.gateway.js';
import { NotificationService } from './notification.service.js';

@Module({
  controllers: [NotificationController],
  providers: [NotificationGateway, NotificationService],
  exports: [NotificationService],
})
export class NotificationModule implements OnModuleInit {
  constructor(
    private readonly events: DomainEventsService,
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationGateway,
  ) {}

  onModuleInit() {
    // UC14: mọi lần đơn đổi trạng thái (shop, hãng vận chuyển, người mua hủy, hệ thống tự động)
    // đều đi qua outbox ORDER_STATUS_CHANGED → đẩy 'order:updated' qua WebSocket sau khi đã commit.
    this.events.on('ORDER_STATUS_CHANGED', async (event) => {
      const order = await this.prisma.order.findUnique({
        where: { id: event.aggregateId },
        select: { userId: true, createdById: true, status: true },
      });
      if (!order) return;
      this.gateway.emitOrderUpdated(
        { userId: order.userId, shopId: event.shopId ?? order.createdById },
        {
          orderId: event.aggregateId,
          status: order.status,
          at: new Date().toISOString(),
        },
      );
    });
  }
}
