import { Module } from '@nestjs/common';
import { OrderModule } from '../../ordering/order/order.module.js';
import { ShippingModule } from '../shipping/shipping.module.js';
import {
  FulfillmentController,
  OrderVerifyController,
} from './fulfillment.controller.js';
import { FulfillmentService } from './fulfillment.service.js';

@Module({
  imports: [OrderModule, ShippingModule],
  controllers: [FulfillmentController, OrderVerifyController],
  providers: [FulfillmentService],
})
export class FulfillmentModule {}
