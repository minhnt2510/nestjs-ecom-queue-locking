import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { VerificationCodeType } from '../../../../../generated/prisma/client.js';
import { ConfigService } from '../../../../shared/config/config.service.js';
import { MessageService } from '../../../../shared/messages/index.js';
import { VerificationCodeRepository } from '../../../../shared/repositories/verification-code.repository.js';
import { MailService } from '../../../../shared/services/mail.service.js';
import ms from 'ms';

@Injectable()
export class OtpService {
  constructor(
    private readonly verificationCodeRepository: VerificationCodeRepository,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly messageService: MessageService,
  ) {}

  generateCode(): string {
    // Bộ sinh số an toàn cho mật mã (Math.random đoán được)
    return randomInt(100000, 1000000).toString();
  }

  async sendOtp(email: string, type: VerificationCodeType) {
    await this.verificationCodeRepository.deleteByEmailAndType(email, type);

    const code = this.generateCode();
    const expiresIn = this.configService.get('OTP_EXPIRES_IN');
    const expiresAt = new Date(Date.now() + ms(expiresIn as ms.StringValue));

    await this.verificationCodeRepository.create({
      email,
      code,
      type,
      expiresAt,
    });

    await this.mailService.sendOtpEmail(email, code, type);

    return { message: this.messageService.t('otpSent') };
  }

  async verifyOtp(email: string, code: string, type: VerificationCodeType) {
    const record = await this.verificationCodeRepository.findValid(
      email,
      code,
      type,
    );

    if (!record) {
      return { valid: false };
    }

    await this.verificationCodeRepository.deleteByEmailAndType(email, type);

    return { valid: true };
  }
}
