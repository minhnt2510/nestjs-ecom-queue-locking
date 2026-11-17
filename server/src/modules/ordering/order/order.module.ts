import { Module } from '@nestjs/common';
import { FinanceModule } from '../../finance/wallet/finance.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { PaymentModule } from '../payment/payment.module.js';
import { RiskModule } from '../../finance/risk/risk.module.js';
import {
  BuyerOrderController,
  SellerOrderController,
} from './order.controller.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [FinanceModule, NotificationModule, PaymentModule, RiskModule],
  controllers: [BuyerOrderController, SellerOrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
