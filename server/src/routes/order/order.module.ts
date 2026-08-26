import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module.js';
import { OrderController } from './order.controller.js';
import { OrderService } from './order.service.js';

@Module({
  imports: [FinanceModule],
  controllers: [OrderController],
  providers: [OrderService],
})
export class OrderModule {}
