import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { ROLES } from '../../common/constants/role.constants.js';
import type { AuthUser } from './auth.guard.js';

/** Seller scope is checked separately from permissions, which may also exist on USER roles. */
@Injectable()
export class SellerRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<Request>()['user'] as
      AuthUser | undefined;
    if (user?.roleName !== ROLES.SELLER) {
      throw new ForbiddenException(
        'Chỉ tài khoản người bán được truy cập chức năng của shop.',
      );
    }
    return true;
  }
}
