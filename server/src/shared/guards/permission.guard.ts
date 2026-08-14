import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { REQUIRE_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';
import { MessageService } from '../messages/index.js';
import { PermissionCacheService } from '../services/permission-cache.service.js';
import type { AuthUser } from './auth.guard.js';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionCache: PermissionCacheService,
    private readonly messageService: MessageService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request['user'] as AuthUser;
    const permissions = await this.permissionCache.getByRoleId(user.roleId);

    const missing = required.filter((p) => !permissions.has(p));
    if (missing.length > 0) {
      throw new ForbiddenException(this.messageService.t('permissionDenied'));
    }

    return true;
  }
}
