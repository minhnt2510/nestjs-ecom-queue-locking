import { Injectable, Logger } from '@nestjs/common';
import { render } from '@react-email/render';
import { Resend } from 'resend';
import { OtpEmail } from '../../mailer/templates/otp-email.js';
import {
  OrderConfirmationEmail,
  type OrderEmailItem,
} from '../../mailer/templates/order-confirmation-email.js';
import { OrderStatusEmail } from '../../mailer/templates/order-status-email.js';
import { ConfigService } from '../config/config.service.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
  }

  async sendOtpEmail(email: string, code: string, type: string) {
    const html = await render(OtpEmail({ email, code, type }));

    if (!this.resend) {
      this.logger.log(`[DEV] OTP for ${email} (${type}): ${code}`);
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.configService.get('EMAIL_FROM'),
      to: email,
      subject: `Mã xác thực ${type}`,
      html,
    });

    if (error) {
      this.logger.error(`Resend failed: ${error.message}`);
    }
  }

  /** Gửi email xác nhận đơn hàng — không throw khi chưa cấu hình Resend. */
  async sendOrderConfirmationEmail(
    email: string,
    data: {
      name: string;
      orderId: number;
      items: OrderEmailItem[];
      total: number;
    },
  ) {
    const html = await render(
      OrderConfirmationEmail({
        name: data.name,
        orderId: data.orderId,
        items: data.items,
        total: data.total,
      }),
    );

    if (!this.resend) {
      this.logger.log(
        `[DEV] Order #${data.orderId} confirmation for ${email} (${data.items.length} items, total ${data.total})`,
      );
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.configService.get('EMAIL_FROM'),
      to: email,
      subject: `Xác nhận đơn hàng #${data.orderId}`,
      html,
    });

    if (error) {
      this.logger.error(`Resend failed: ${error.message}`);
    }
  }

  /** Gửi email thông báo trạng thái đơn hàng — không throw khi chưa cấu hình Resend. */
  async sendOrderStatusEmail(
    email: string,
    data: { name: string; orderId: number; statusLabel: string; statusNote: string },
  ) {
    const html = await render(
      OrderStatusEmail({
        name: data.name,
        orderId: data.orderId,
        statusLabel: data.statusLabel,
        statusNote: data.statusNote,
      }),
    );

    if (!this.resend) {
      this.logger.log(
        `[DEV] Order #${data.orderId} status for ${email}: ${data.statusLabel}`,
      );
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.configService.get('EMAIL_FROM'),
      to: email,
      subject: `Cập nhật đơn hàng #${data.orderId}: ${data.statusLabel}`,
      html,
    });

    if (error) {
      this.logger.error(`Resend failed: ${error.message}`);
    }
  }
}
