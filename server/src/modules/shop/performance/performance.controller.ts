import { Controller, Get, Query } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { SellerRoleGuard } from '../../../core/guards/seller-role.guard.js';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../../core/swagger/api-zod.decorators.js';
import {
  PerformanceQueryDto,
  ProgramReportDto,
} from './dto/performance.dto.js';
import { PerformanceService } from './performance.service.js';

/** Hiệu quả bán hàng của shop (GĐ7.8). */
@ApiTags('seller-performance')
@Controller('seller/performance')
@UseGuards(SellerRoleGuard)
export class PerformanceController {
  constructor(private readonly perf: PerformanceService) {}

  @Get('programs')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(ProgramReportDto)
  programs(@Query() q: PerformanceQueryDto, @CurrentUser() user: AuthUser) {
    return this.perf.programs(user.shopId, q.days);
  }
}
