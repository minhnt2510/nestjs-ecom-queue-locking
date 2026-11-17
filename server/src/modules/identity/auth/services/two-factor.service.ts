import { Injectable } from '@nestjs/common';
import { generateSecret, generateURI, verifySync } from 'otplib';

@Injectable()
export class TwoFactorService {
  generateSecret(): string {
    return generateSecret();
  }

  generateOtpAuthUrl(email: string, secret: string): string {
    return generateURI({
      issuer: 'KhoaLuanTotNghiep',
      label: email,
      secret,
    });
  }

  verify(code: string, secret: string): boolean {
    return verifySync({ token: code, secret }).valid;
  }
}
