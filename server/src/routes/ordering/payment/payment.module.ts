import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  BuyerPaymentController,
  ManagePaymentController,
  SepayWebhookController,
  VnpayWebhookController,
} from './payment.controller.js';
import { PaymentService } from './payment.service.js';
import { VnpayPaymentProvider } from './vnpay-payment.provider.js';

@Module({
  imports: [NotificationModule],
  controllers: [
    BuyerPaymentController,
    VnpayWebhookController,
    SepayWebhookController,
    ManagePaymentController,
  ],
  providers: [PaymentService, VnpayPaymentProvider],
  exports: [PaymentService],
})
export class PaymentModule {}
