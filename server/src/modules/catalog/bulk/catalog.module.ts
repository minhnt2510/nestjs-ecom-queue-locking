import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { ProductModule } from '../product/product.module.js';
import { CatalogAutomationService } from './catalog-automation.service.js';
import {
  CatalogController,
  PublicCatalogController,
} from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  imports: [NotificationModule, ProductModule],
  controllers: [CatalogController, PublicCatalogController],
  providers: [CatalogService, CatalogAutomationService],
})
export class CatalogModule {}
