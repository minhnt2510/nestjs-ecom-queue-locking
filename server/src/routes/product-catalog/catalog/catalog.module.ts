import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { ProductModule } from '../product/product.module.js';
import { CatalogAutomationService } from './catalog-automation.service.js';
import { CatalogExcelService } from './catalog-excel.service.js';
import {
  CatalogController,
  PublicCatalogController,
  StockSubscriptionController,
} from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  imports: [NotificationModule, ProductModule],
  controllers: [
    CatalogController,
    PublicCatalogController,
    StockSubscriptionController,
  ],
  providers: [CatalogService, CatalogAutomationService, CatalogExcelService],
})
export class CatalogModule {}
