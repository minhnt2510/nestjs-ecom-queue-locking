import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { WalletRevenueService } from './wallet-revenue.service.js';
import { WithdrawalService } from './withdrawal.service.js';
import { ManageWithdrawalController } from './manage-withdrawal.controller.js';
import { ManageReconciliationController } from './manage-reconciliation.controller.js';
import { ReconciliationService } from './reconciliation.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [
    FinanceController,
    ManageWithdrawalController,
    ManageReconciliationController,
  ],
  providers: [
    FinanceService,
    ReconciliationService,
    WalletRevenueService,
    WithdrawalService,
  ],
  exports: [FinanceService, WalletRevenueService, WithdrawalService],
})
export class FinanceModule {}
