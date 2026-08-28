import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module.js';
import { BuyerOrderController, SellerOrderController } from './order.controller.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [FinanceModule],
  controllers: [BuyerOrderController, SellerOrderController],
  providers: [OrderService],
})
export class OrderModule {}
