import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../shared/services/prisma.service.js';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prismaService: PrismaService,
  ) {}

  async generateAccessToken(payload: {
    sub: number;
    email: string;
    roleId: number;
  }): Promise<string> {
    return this.jwtService.signAsync(payload, { expiresIn: '15m' });
  }

  async generateRefreshToken(userId: number): Promise<string> {
    const token = await this.jwtService.signAsync(
      { sub: userId },
      { expiresIn: '7d' },
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prismaService.refreshToken.create({
      data: { token, userId, expiresAt },
    });

    return token;
  }

  async verifyRefreshToken(
    token: string,
  ): Promise<{ sub: number }> {
    const stored = await this.prismaService.refreshToken.findUnique({
      where: { token },
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return this.jwtService.verifyAsync<{ sub: number }>(token);
  }

  async rotateRefreshToken(oldToken: string, userId: number): Promise<string> {
    await this.prismaService.refreshToken.delete({
      where: { token: oldToken },
    });

    return this.generateRefreshToken(userId);
  }

  async deleteRefreshToken(token: string): Promise<void> {
    await this.prismaService.refreshToken.deleteMany({
      where: { token },
    });
  }
}
