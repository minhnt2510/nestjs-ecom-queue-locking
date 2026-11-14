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

  async rotateRefreshToken(oldToken: string, userId: number): Promise<string> {
    await this.refreshTokenRepository.deleteByToken(oldToken);

    return this.generateRefreshToken(userId);
  }

  async deleteRefreshToken(token: string): Promise<void> {
    await this.refreshTokenRepository.deleteManyByToken(token);
  }
}
