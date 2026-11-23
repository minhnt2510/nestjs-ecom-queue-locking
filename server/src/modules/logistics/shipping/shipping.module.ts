import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { OrderModule } from '../../ordering/order/order.module.js';
import {
  AreaController,
  SellerShipmentController,
  ShippingWebhookController,
} from './shipping.controller.js';
import { ShipmentService } from './shipment.service.js';
import { ShippingProviderRegistry } from './providers/shipping-provider.registry.js';
import { SimCarrierProvider } from './providers/sim-carrier.provider.js';
import {
  FulfillmentController,
  OrderVerifyController,
} from './fulfillment/fulfillment.controller.js';
import { FulfillmentService } from './fulfillment/fulfillment.service.js';

/** Vận chuyển: vận đơn, webhook hãng vận chuyển, xử lý đơn hàng loạt, in nhãn, tự hủy đơn quá hạn. */
@Module({
  imports: [OrderModule, NotificationModule],
  controllers: [
    AreaController,
    ShippingWebhookController,
    SellerShipmentController,
    FulfillmentController,
    OrderVerifyController,
  ],
  providers: [
    ShipmentService,
    SimCarrierProvider,
    ShippingProviderRegistry,
    FulfillmentService,
  ],
  exports: [ShipmentService, ShippingProviderRegistry],
})
export class ShippingModule {}
