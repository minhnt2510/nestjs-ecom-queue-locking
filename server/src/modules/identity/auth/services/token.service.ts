import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MessageService } from '../../../../core/messages/messages.js';
import { RefreshTokenRepository } from '../../../../domain/repositories/refresh-token.repository.js';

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
    roleName: string;
    shopId: number;
  }): Promise<string> {
    return this.jwtService.signAsync(payload, { expiresIn: '15m' });
  }

  async generateRefreshToken(userId: number): Promise<string> {
    const token = await this.jwtService.signAsync(
      { sub: userId, jti: randomUUID() },
      { expiresIn: '7d' },
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.refreshTokenRepository.create({
      token,
      expiresAt,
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

  /**
   * Kiểm tra chữ ký và đổi refresh token lấy userId, đồng thời thu hồi token đó trong cùng một câu lệnh.
   * Hai yêu cầu dùng cùng một token cùng lúc chỉ một yêu cầu thành công (chống dùng lại token cũ).
   * Access token (không có jti) không thể dùng thay refresh token.
   */
  async consumeRefreshToken(token: string): Promise<{ sub: number }> {
    const invalid = () =>
      new UnauthorizedException(this.messageService.t('invalidRefreshToken'));
    let payload: { sub?: unknown; jti?: unknown };
    try {
      payload = await this.jwtService.verifyAsync(token);
    } catch {
      throw invalid();
    }
    if (
      typeof payload.jti !== 'string' ||
      typeof payload.sub !== 'number' ||
      !Number.isSafeInteger(payload.sub) ||
      payload.sub <= 0
    ) {
      throw invalid();
    }
    if ((await this.refreshTokenRepository.consume(token)) !== 1) {
      throw invalid();
    }
    return { sub: payload.sub };
  }

  async rotateRefreshToken(oldToken: string, userId: number): Promise<string> {
    await this.refreshTokenRepository.deleteByToken(oldToken);
    return this.generateRefreshToken(userId);
  }

  async deleteRefreshToken(token: string): Promise<void> {
    await this.refreshTokenRepository.deleteManyByToken(token);
  }
}
