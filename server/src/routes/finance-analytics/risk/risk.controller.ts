import {
  Body,
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  RiskCaseStatus,
  RiskPriority,
  RiskRule,
} from '../../../../generated/prisma/client.js';
import {
  PERMISSIONS,
  ROLES,
} from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { RiskService } from './risk.service.js';

@ApiTags('manage admin cod risk')
@Controller('manage/admin/risk-cases')
@RequirePermissions(PERMISSIONS.analytics.read)
export class RiskController {
  constructor(private readonly risk: RiskService) {}

  private admin(user: AuthUser) {
    if (user.roleName !== ROLES.ADMIN)
      throw new ForbiddenException('Chỉ Admin được xem và rà soát rủi ro COD');
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: RiskCaseStatus,
    @Query('priority') priority?: RiskPriority,
    @Query('rule') rule?: RiskRule,
    @Query('activeOnly') activeOnly?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    this.admin(user);
    const safeStatus = Object.values(RiskCaseStatus).includes(
      status as RiskCaseStatus,
    )
      ? status
      : undefined;
    const safePriority = Object.values(RiskPriority).includes(
      priority as RiskPriority,
    )
      ? priority
      : undefined;
    const safeRule = Object.values(RiskRule).includes(rule as RiskRule)
      ? rule
      : undefined;
    const safePage = Math.min(
      100000,
      Math.max(1, Math.floor(Number(page) || 1)),
    );
    const safeLimit = Math.min(
      50,
      Math.max(1, Math.floor(Number(limit) || 20)),
    );
    return this.risk.list({
      status: safeStatus,
      priority: safePriority,
      rule: safeRule,
      activeOnly: activeOnly === 'true',
      page: safePage,
      limit: safeLimit,
    });
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    this.admin(user);
    return this.risk.summary();
  }

  @Post('scan')
  scan(@CurrentUser() user: AuthUser) {
    this.admin(user);
    return this.risk.scan();
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    this.admin(user);
    return this.risk.detail(id);
  }

  @Post(':id/ai-summary')
  aiSummary(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    this.admin(user);
    return this.risk.aiSummary(id, user.sub);
  }

  @Patch(':id/review')
  review(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: RiskCaseStatus; reason?: string },
  ) {
    this.admin(user);
    if (
      !body ||
      typeof body !== 'object' ||
      typeof body.status !== 'string' ||
      (body.reason !== undefined && typeof body.reason !== 'string')
    ) {
      throw new BadRequestException('Dữ liệu rà soát không hợp lệ');
    }
    if (body.reason && body.reason.length > 1000)
      throw new BadRequestException('Lý do không được vượt quá 1000 ký tự');
    return this.risk.review(id, body.status, body.reason, user.sub);
  }
}
