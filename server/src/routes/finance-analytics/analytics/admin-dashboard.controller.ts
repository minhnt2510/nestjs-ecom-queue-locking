import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import {
  PERMISSIONS,
  ROLES,
} from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';
import { AdminDashboardResponseDto } from './dto/analytics.dto.js';
import { AdminDashboardService } from './admin-dashboard.service.js';

@ApiTags('manage admin dashboard')
@Controller('manage/admin')
export class AdminDashboardController {
  constructor(private readonly dashboardService: AdminDashboardService) {}

  @Get('dashboard')
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ApiZodOkResponse(AdminDashboardResponseDto)
  @ZodSerializerDto(AdminDashboardResponseDto)
  dashboard(@Query('days') days?: string, @CurrentUser() user?: AuthUser) {
    if (user?.roleName !== ROLES.ADMIN) {
      throw new ForbiddenException(
        'Chỉ quản trị viên được xem bảng điều khiển toàn sàn',
      );
    }
    return this.dashboardService.adminDashboard(Number(days ?? 14));
  }
}
