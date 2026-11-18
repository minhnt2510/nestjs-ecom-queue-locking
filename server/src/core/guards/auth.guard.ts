import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/is-public.decorator.js';
import { MessageService } from '../messages/messages.js';
import { UserRepository } from '../../domain/repositories/user.repository.js';

export interface AuthUser {
  sub: number;
  email: string;
  roleName: string;
  /** Shop đang thao tác = chính tài khoản seller (không còn tài khoản phụ) */
  shopId: number;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly messageService: MessageService,
    private readonly userRepository: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException(this.messageService.t('missingToken'));
    }

    let payload: Partial<AuthUser> & { jti?: unknown; exp?: unknown };
    try {
      payload = await this.jwtService.verifyAsync<typeof payload>(token);
    } catch {
      throw new UnauthorizedException(this.messageService.t('invalidToken'));
    }

    // Access and refresh tokens currently share a signing key. A refresh JWT
    // must not become an access token just because its sub can be looked up.
    if (
      !payload ||
      typeof payload !== 'object' ||
      payload.jti !== undefined ||
      typeof payload.exp !== 'number' ||
      !Number.isSafeInteger(payload.sub) ||
      (payload.sub ?? 0) <= 0 ||
      !Number.isSafeInteger(payload.shopId) ||
      (payload.shopId ?? 0) <= 0 ||
      typeof payload.email !== 'string' ||
      !payload.email ||
      typeof payload.roleName !== 'string' ||
      !payload.roleName
    ) {
      throw new UnauthorizedException(this.messageService.t('invalidToken'));
    }

    // Đọc trạng thái hiện tại để khóa tài khoản / đổi vai trò có hiệu lực ngay.
    const user = await this.userRepository.findAuthStateById(payload.sub!);
    if (!user) {
      throw new UnauthorizedException(this.messageService.t('invalidToken'));
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException(this.messageService.t('accountBlocked'));
    }
    request['user'] = {
      sub: user.id,
      email: user.email,
      roleName: user.role,
      shopId: user.id,
    } satisfies AuthUser;

    return true;
  }

  private extractToken(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
