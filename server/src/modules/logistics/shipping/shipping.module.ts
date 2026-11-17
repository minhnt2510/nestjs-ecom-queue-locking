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

@Module({
  imports: [OrderModule, NotificationModule],
  controllers: [
    AreaController,
    ShippingWebhookController,
    SellerShipmentController,
  ],
  providers: [ShipmentService, SimCarrierProvider, ShippingProviderRegistry],
  exports: [ShipmentService, ShippingProviderRegistry],
})
export class ShippingModule {}
