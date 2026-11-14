import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../../finance-analytics/analytics/analytics.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { ManageProductController } from './manage-product.controller.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';

@Module({
  imports: [AnalyticsModule, NotificationModule],
  controllers: [ProductController, ManageProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule {}
