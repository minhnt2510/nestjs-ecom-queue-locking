import { Module } from '@nestjs/common';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { ManageWithdrawalController } from './manage-withdrawal.controller.js';

@Module({
  controllers: [FinanceController, ManageWithdrawalController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
