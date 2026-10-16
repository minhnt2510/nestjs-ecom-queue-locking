import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { PaymentModule } from '../payment/payment.module.js';
import { RiskModule } from '../risk/risk.module.js';
import { BuyerOrderController, SellerOrderController } from './order.controller.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [FinanceModule, NotificationModule, PaymentModule, RiskModule],
  controllers: [BuyerOrderController, SellerOrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
