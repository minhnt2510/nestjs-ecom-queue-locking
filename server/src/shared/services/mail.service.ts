import { Injectable, Logger } from '@nestjs/common';
import { render } from '@react-email/render';
import { Resend } from 'resend';
import { OtpEmail } from '../../mailer/templates/otp-email.js';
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
}
