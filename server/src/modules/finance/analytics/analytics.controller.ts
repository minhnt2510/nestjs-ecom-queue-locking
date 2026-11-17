import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../../core/swagger/api-zod.decorators.js';
import { AnalyticsOverviewResponseDto } from './dto/analytics.dto.js';
import { AnalyticsService } from './analytics.service.js';

@ApiTags('manage analytics')
@Controller('manage/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ApiZodOkResponse(AnalyticsOverviewResponseDto)
  @ZodSerializerDto(AnalyticsOverviewResponseDto)
  overview(@Query('days') days?: string, @CurrentUser() user?: AuthUser) {
    return this.analyticsService.overview(user!.sub, Number(days ?? 30));
  }
}
