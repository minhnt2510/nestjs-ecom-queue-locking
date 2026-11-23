import { Module, OnModuleInit } from '@nestjs/common';
import { DomainEventsService } from '../../../core/events/domain-events.service.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { ManageProductController } from './manage-product.controller.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';
import { InventoryController } from './inventory/inventory.controller.js';

/** Sản phẩm, SKU và kho của người bán. */
@Module({
  imports: [NotificationModule],
  controllers: [
    ProductController,
    ManageProductController,
    InventoryController,
  ],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule implements OnModuleInit {
  constructor(
    private readonly events: DomainEventsService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    // Cảnh báo sắp hết hàng: phát từ outbox sau khi đơn/điều chỉnh đã commit.
    this.events.on('STOCK_LOW', async (event) => {
      if (!event.shopId) return;
      const p = event.payload as { after?: number; threshold?: number };
      await this.notifications.notifyShop(event.shopId, {
        type: 'PRODUCT',
        title: p.after === 0 ? 'SKU đã hết hàng' : 'SKU sắp hết hàng',
        message:
          p.after === 0
            ? `SKU #${event.aggregateId} đã hết hàng. Nhập thêm tại trang Kho.`
            : `SKU #${event.aggregateId} còn ${p.after ?? '?'} (ngưỡng ${p.threshold ?? '?'}). Nhập thêm tại trang Kho.`,
        referenceId: event.aggregateId,
        referenceType: 'SKU',
      });
    });
  }
}
