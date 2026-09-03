import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { ManageWithdrawalController } from './manage-withdrawal.controller.js';

@Module({
  imports: [NotificationModule],
  controllers: [FinanceController, ManageWithdrawalController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
