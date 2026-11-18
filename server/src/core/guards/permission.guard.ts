import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  ROLE_PERMISSIONS,
  type RoleName,
} from '../../common/constants/role.constants.js';
import { REQUIRE_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';
import { MessageService } from '../messages/messages.js';
import type { AuthUser } from './auth.guard.js';

/** Kiểm quyền theo bảng cố định ROLE_PERMISSIONS của vai trò. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly messageService: MessageService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) return true;

    const user = context.switchToHttp().getRequest<Request>()['user'] as
      AuthUser | undefined;
    const granted = user ? ROLE_PERMISSIONS[user.roleName as RoleName] : null;
    if (!granted || required.some((p) => !granted.has(p))) {
      throw new ForbiddenException(this.messageService.t('permissionDenied'));
    }
    return true;
  }
}
