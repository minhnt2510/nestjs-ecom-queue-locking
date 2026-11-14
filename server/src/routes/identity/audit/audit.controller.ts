import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuditLogService } from '../../../shared/audit/audit-log.service.js';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';
import { AuditLogListResponseDto, AuditLogQueryDto } from './dto/audit.dto.js';

/**
 * Nhật ký thao tác của shop (GĐ1.5): ai đổi trạng thái đơn, chỉnh tồn, đổi giá, khi nào.
 * Chỉ chủ shop (quyền quản lý tài khoản phụ) xem được, vì nhật ký ghi cả thao tác của nhân viên.
 */
@ApiTags('seller-audit')
@Controller('seller/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditLogService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.subAccount.read)
  @ApiZodOkResponse(AuditLogListResponseDto)
  list(@CurrentUser() user: AuthUser, @Query() query: AuditLogQueryDto) {
    return this.audit.list(user.shopId, {
      action: query.action,
      entityType: query.entityType,
      entityId: query.entityId,
      from: query.from
        ? new Date(`${query.from}T00:00:00.000+07:00`)
        : undefined,
      to: query.to ? new Date(`${query.to}T23:59:59.999+07:00`) : undefined,
      page: query.page,
      limit: query.limit,
    });
  }
}
