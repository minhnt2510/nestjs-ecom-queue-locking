import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module.js';
import { BuyerReturnsController, SellerReturnsController } from './returns.controller.js';
import { ReturnsService } from './returns.service.js';

/** GĐ8 trả hàng một phần. `ReturnsService` export cho module Admin phân xử (Codex, A4): listDisputes, resolveDispute. */
@Module({
  imports: [NotificationModule],
  controllers: [BuyerReturnsController, SellerReturnsController],
  providers: [ReturnsService],
  exports: [ReturnsService],
})
export class ReturnsModule {}
