import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module.js';
import { ManageProductController } from './manage-product.controller.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';

@Module({
  imports: [AnalyticsModule],
  controllers: [ProductController, ManageProductController],
  providers: [ProductService],
})
export class ProductModule {}
