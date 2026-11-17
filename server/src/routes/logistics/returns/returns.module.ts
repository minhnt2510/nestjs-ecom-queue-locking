import { Module } from '@nestjs/common';
import { AiModule } from '../../ai-services/ai/ai.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  BuyerReturnsController,
  ManageReturnsController,
  SellerReturnsController,
} from './returns.controller.js';
import { ReturnDisputeService } from './return-dispute.service.js';
import { ReturnOverdueService } from './return-overdue.service.js';
import { ReturnRefundService } from './return-refund.service.js';
import { ReturnsSupportService } from './returns-support.service.js';
import { ReturnsService } from './returns.service.js';
import { ShopReturnsService } from './shop-returns.service.js';

/** GĐ8 trả hàng một phần: người mua, shop, sàn phân xử tranh chấp, hoàn tiền, nhắc quá hạn. */
@Module({
  imports: [NotificationModule, AiModule],
  controllers: [
    BuyerReturnsController,
    SellerReturnsController,
    ManageReturnsController,
  ],
  providers: [
    ReturnsSupportService,
    ReturnRefundService,
    ReturnsService,
    ShopReturnsService,
    ReturnDisputeService,
    ReturnOverdueService,
  ],
})
export class ReturnsModule {}
