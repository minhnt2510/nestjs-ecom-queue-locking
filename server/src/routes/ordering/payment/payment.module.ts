import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  BuyerPaymentController,
  ManagePaymentController,
  SepayWebhookController,
  VnpayWebhookController,
} from './payment.controller.js';
import { PaymentService } from './payment.service.js';
import { VnpayGateway } from './gateways/vnpay.gateway.js';
import { PaymentConfirmationService } from './payment-confirmation.service.js';
import { PaymentRefundService } from './payment-refund.service.js';
import { PaymentReservationService } from './payment-reservation.service.js';
import { PaymentWebhookService } from './payment-webhook.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [
    BuyerPaymentController,
    VnpayWebhookController,
    SepayWebhookController,
    ManagePaymentController,
  ],
  providers: [
    PaymentService,
    PaymentReservationService,
    PaymentConfirmationService,
    PaymentWebhookService,
    PaymentRefundService,
    VnpayGateway,
  ],
  exports: [PaymentRefundService],
})
export class PaymentModule {}
