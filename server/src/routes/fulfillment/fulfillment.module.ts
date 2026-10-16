import { Module } from '@nestjs/common';
import { OrderModule } from '../order/order.module.js';
import { ShippingModule } from '../shipping/shipping.module.js';
import { FulfillmentController } from './fulfillment.controller.js';
import { FulfillmentService } from './fulfillment.service.js';

@Module({
  imports: [OrderModule, ShippingModule],
  controllers: [FulfillmentController],
  providers: [FulfillmentService],
})
export class FulfillmentModule {}
