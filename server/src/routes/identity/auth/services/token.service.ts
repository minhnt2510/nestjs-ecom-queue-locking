import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MessageService } from '../../../../shared/messages/index.js';
import { RefreshTokenRepository } from '../../../../shared/repositories/refresh-token.repository.js';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly messageService: MessageService,
  ) {}

  async generateAccessToken(payload: {
    sub: number;
    email: string;
    roleId: number;
    roleName: string;
    shopId: number;
  }): Promise<string> {
    return this.jwtService.signAsync(payload, { expiresIn: '15m' });
  }

  /** Refresh token lưu kèm thông tin thiết bị đăng nhập (deviceToken, IP, user-agent). */
  async generateRefreshToken(
    userId: number,
    device: {
      deviceToken?: string | null;
      ip?: string | null;
      userAgent?: string | null;
    } = {},
  ): Promise<string> {
    const token = await this.jwtService.signAsync(
      { sub: userId, jti: randomUUID() },
      { expiresIn: '7d' },
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.refreshTokenRepository.create({
      token,
      expiresAt,
      deviceToken: device.deviceToken ?? null,
      ip: device.ip ?? null,
      userAgent: device.userAgent ?? null,
      user: { connect: { id: userId } },
    });

    return token;
  }

  async verifyRefreshToken(token: string): Promise<{ sub: number }> {
    const stored = await this.refreshTokenRepository.findByToken(token);

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException(
        this.messageService.t('invalidRefreshToken'),
      );
    }

    return this.jwtService.verifyAsync<{ sub: number }>(token);
  }

  /** Đổi refresh token mới, giữ thông tin thiết bị của phiên cũ. */
  async rotateRefreshToken(oldToken: string, userId: number): Promise<string> {
    const old = await this.refreshTokenRepository.deleteByToken(oldToken);
    return this.generateRefreshToken(userId, old);
  }

  async deleteRefreshToken(token: string): Promise<void> {
    await this.refreshTokenRepository.deleteManyByToken(token);
  }
}
