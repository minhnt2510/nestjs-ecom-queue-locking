import { Controller, Get, Query } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';
import {
  FunnelDto,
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

  @Get('funnel')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(FunnelDto)
  funnel(@Query() q: PerformanceQueryDto, @CurrentUser() user: AuthUser) {
    return this.perf.funnel(user.shopId, q.days);
  }

  @Get('programs')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(ProgramReportDto)
  programs(@Query() q: PerformanceQueryDto, @CurrentUser() user: AuthUser) {
    return this.perf.programs(user.shopId, q.days);
  }
}
