import { Injectable, Logger } from '@nestjs/common';
import { VerificationCodeType } from '../../../../generated/prisma/client.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import { VerificationCodeRepository } from '../../../shared/repositories/verification-code.repository.js';
import ms from 'ms';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly verificationCodeRepository: VerificationCodeRepository,
    private readonly configService: ConfigService,
  ) {}

  generateCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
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

    this.logger.log(`OTP for ${email} (${type}): ${code}`);

    return { message: 'OTP sent successfully' };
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
