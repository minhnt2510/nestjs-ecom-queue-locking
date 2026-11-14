import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { ROLES } from '../../../../shared/constants/role.constants.js';
import type { AuthUser } from '../../../../shared/guards/auth.guard.js';

@Injectable()
export class AdminManagementGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<Request>()['user'] as
      AuthUser | undefined;
    if (user?.roleName !== ROLES.ADMIN || user.sub !== user.shopId) {
      throw new ForbiddenException(
        'Chỉ quản trị viên được quản lý tài khoản và phân quyền.',
      );
    }
    return true;
  }
}
