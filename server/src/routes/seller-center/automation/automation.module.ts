import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { OrderModule } from '../../ordering/order/order.module.js';
import { PromotionModule } from '../../marketing/promotion/promotion.module.js';
import { ShippingModule } from '../../logistics/shipping/shipping.module.js';
import { AutomationController } from './automation.controller.js';
import { AutomationService } from './automation.service.js';

@Module({
  imports: [NotificationModule, OrderModule, PromotionModule, ShippingModule],
  controllers: [AutomationController],
  providers: [AutomationService],
})
export class AutomationModule {}
