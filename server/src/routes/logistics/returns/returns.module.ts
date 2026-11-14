import { Module } from '@nestjs/common';
import { AiModule } from '../../ai-services/ai/ai.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  BuyerReturnsController,
  ManageReturnsController,
  SellerReturnsController,
} from './returns.controller.js';
import { ReturnsService } from './returns.service.js';

/** GĐ8 trả hàng một phần. `ReturnsService` export cho module Admin phân xử (Codex, A4): listDisputes, resolveDispute. */
@Module({
  imports: [NotificationModule, AiModule],
  controllers: [
    BuyerReturnsController,
    SellerReturnsController,
    ManageReturnsController,
  ],
  providers: [ReturnsService],
  exports: [ReturnsService],
})
export class ReturnsModule {}
