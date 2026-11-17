import { Injectable, Logger } from '@nestjs/common';
import { render } from '@react-email/render';
import nodemailer, { type Transporter } from 'nodemailer';
import { Resend } from 'resend';
import { OtpEmail } from '../../mailer/templates/otp-email.js';
import {
  OrderConfirmationEmail,
  type OrderEmailItem,
} from '../../mailer/templates/order-confirmation-email.js';
import { OrderStatusEmail } from '../../mailer/templates/order-status-email.js';
import { WalletChangeEmail } from '../../mailer/templates/wallet-change-email.js';
import { NoticeEmail } from '../../mailer/templates/notice-email.js';
import { ConfigService } from '../config/config.service.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;

    const smtpUser = this.configService.get('SMTP_USER');
    const smtpPass = this.configService.get('SMTP_PASS');
    if (smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        service: this.configService.get('SMTP_SERVICE') || 'gmail',
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      this.logger.log(`Nodemailer SMTP configured with user: ${smtpUser}`);
    }
  }

  async sendOtpEmail(email: string, code: string, type: string) {
    const html = await render(OtpEmail({ email, code, type }));

    const subject =
      type === 'PASSWORD_RESET'
        ? 'Mã xác thực đặt lại mật khẩu'
        : type === 'LOGIN_OTP'
          ? 'Mã OTP đăng nhập tài khoản'
          : `Mã xác thực ${type}`;

    if (this.transporter) {
      try {
        const from =
          this.configService.get('SMTP_FROM') ||
          `"Sàn Thương Mại Điện Tử" <${this.configService.get('SMTP_USER')}>`;
        await this.transporter.sendMail({
          from,
          to: email,
          subject,
          html,
        });
        // Không ghi mã OTP vào log: ai đọc được log sẽ đăng nhập được bằng mã đó.
        this.logger.log(`[SMTP] OTP sent to ${email} (${type})`);
        return;
      } catch (err: any) {
        this.logger.error(`[SMTP] Failed to send OTP email: ${err.message}`);
      }
    }

    if (this.resend) {
      const { error } = await this.resend.emails.send({
        from: this.configService.get('EMAIL_FROM'),
        to: email,
        subject,
        html,
      });

      if (error) {
        this.logger.error(`Resend failed: ${error.message}`);
      }
      return;
    }

    // Chưa cấu hình SMTP/Resend: chỉ môi trường phát triển mới in mã ra console để test.
    if (this.configService.get('NODE_ENV') === 'production') {
      this.logger.error(
        `Chưa cấu hình gửi email (SMTP/Resend) — không gửi được OTP (${type}) tới ${email}`,
      );
      return;
    }
    this.logger.log(`[DEV] OTP for ${email} (${type}): ${code}`);
  }

  /** Gửi email xác nhận đơn hàng — không throw khi chưa cấu hình Resend / SMTP. */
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

    const subject = `Xác nhận đơn hàng #${data.orderId}`;

    if (this.transporter) {
      try {
        const from =
          this.configService.get('SMTP_FROM') ||
          `"Sàn Thương Mại Điện Tử" <${this.configService.get('SMTP_USER')}>`;
        await this.transporter.sendMail({
          from,
          to: email,
          subject,
          html,
        });
        this.logger.log(
          `[SMTP] Order confirmation #${data.orderId} sent to ${email}`,
        );
        return;
      } catch (err: any) {
        this.logger.error(
          `[SMTP] Failed to send order confirmation email: ${err.message}`,
        );
      }
    }

    if (this.resend) {
      const { error } = await this.resend.emails.send({
        from: this.configService.get('EMAIL_FROM'),
        to: email,
        subject,
        html,
      });

      if (error) {
        this.logger.error(`Resend failed: ${error.message}`);
      }
      return;
    }

    this.logger.log(
      `[DEV] Order #${data.orderId} confirmation for ${email} (${data.items.length} items, total ${data.total})`,
    );
  }

  /** Gửi email thông báo trạng thái đơn hàng — không throw khi chưa cấu hình Resend / SMTP. */
  async sendOrderStatusEmail(
    email: string,
    data: {
      name: string;
      orderId: number;
      statusLabel: string;
      statusNote: string;
    },
  ) {
    const html = await render(
      OrderStatusEmail({
        name: data.name,
        orderId: data.orderId,
        statusLabel: data.statusLabel,
        statusNote: data.statusNote,
      }),
    );

    const subject = `Cập nhật đơn hàng #${data.orderId}: ${data.statusLabel}`;

    if (this.transporter) {
      try {
        const from =
          this.configService.get('SMTP_FROM') ||
          `"Sàn Thương Mại Điện Tử" <${this.configService.get('SMTP_USER')}>`;
        await this.transporter.sendMail({
          from,
          to: email,
          subject,
          html,
        });
        this.logger.log(
          `[SMTP] Order #${data.orderId} status sent to ${email}`,
        );
        return;
      } catch (err: any) {
        this.logger.error(
          `[SMTP] Failed to send order status email: ${err.message}`,
        );
      }
    }

    if (this.resend) {
      const { error } = await this.resend.emails.send({
        from: this.configService.get('EMAIL_FROM'),
        to: email,
        subject,
        html,
      });

      if (error) {
        this.logger.error(`Resend failed: ${error.message}`);
      }
      return;
    }

    this.logger.log(
      `[DEV] Order #${data.orderId} status for ${email}: ${data.statusLabel}`,
    );
  }

  /** UC36: email báo biến động số dư ví shop (nhận doanh thu, trừ hoàn tiền, duyệt/từ chối/chi lệnh rút). */
  async sendWalletChangeEmail(
    email: string,
    data: {
      name: string;
      title: string;
      message: string;
      amount: number;
      balanceAfter?: number | null;
    },
  ) {
    const link = `${this.configService.get('FRONTEND_URL') || 'http://localhost:5173'}/seller/finance`;
    const html = await render(WalletChangeEmail({ ...data, link }));
    const subject = `[Ví người bán] ${data.title}`;

    if (this.transporter) {
      try {
        const from =
          this.configService.get('SMTP_FROM') ||
          `"Sàn Thương Mại Điện Tử" <${this.configService.get('SMTP_USER')}>`;
        await this.transporter.sendMail({ from, to: email, subject, html });
        this.logger.log(`[SMTP] Wallet change email sent to ${email}`);
        return;
      } catch (err: any) {
        this.logger.error(
          `[SMTP] Failed to send wallet change email: ${err.message}`,
        );
      }
    }

    if (this.resend) {
      const { error } = await this.resend.emails.send({
        from: this.configService.get('EMAIL_FROM'),
        to: email,
        subject,
        html,
      });
      if (error) this.logger.error(`Resend failed: ${error.message}`);
      return;
    }

    this.logger.log(
      `[DEV] Wallet change for ${email}: ${data.title} (${data.amount})`,
    );
  }

  /** Email thông báo ngắn (vd. UC28 kết quả duyệt hồ sơ mở shop). `cta.path` là đường dẫn trên frontend. */
  async sendNoticeEmail(
    email: string,
    data: {
      subject: string;
      heading: string;
      lines: string[];
      cta?: { label: string; path: string };
    },
  ) {
    const base =
      this.configService.get('FRONTEND_URL') || 'http://localhost:5173';
    const html = await render(
      NoticeEmail({
        heading: data.heading,
        lines: data.lines,
        cta: data.cta
          ? { label: data.cta.label, href: `${base}${data.cta.path}` }
          : undefined,
      }),
    );

    if (this.transporter) {
      try {
        const from =
          this.configService.get('SMTP_FROM') ||
          `"Sàn Thương Mại Điện Tử" <${this.configService.get('SMTP_USER')}>`;
        await this.transporter.sendMail({
          from,
          to: email,
          subject: data.subject,
          html,
        });
        this.logger.log(`[SMTP] Notice "${data.subject}" sent to ${email}`);
        return;
      } catch (err: any) {
        this.logger.error(`[SMTP] Failed to send notice email: ${err.message}`);
      }
    }

    if (this.resend) {
      const { error } = await this.resend.emails.send({
        from: this.configService.get('EMAIL_FROM'),
        to: email,
        subject: data.subject,
        html,
      });
      if (error) this.logger.error(`Resend failed: ${error.message}`);
      return;
    }

    this.logger.log(`[DEV] Notice for ${email}: ${data.subject}`);
  }
}
