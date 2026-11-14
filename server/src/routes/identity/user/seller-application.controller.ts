import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  ApproveSellerApplicationDto,
  RejectSellerApplicationDto,
  SellerApplicationListDto,
  SellerApplicationQueryDto,
} from './dto/seller-application.dto.js';
import { SellerApplicationService } from './seller-application.service.js';
import { AdminManagementGuard } from '../auth/guards/admin-management.guard.js';

/** UC28: duyệt hồ sơ mở shop (Admin). */
@ApiTags('Seller Applications')
@ApiBearerAuth()
@Controller('manage/seller-applications')
@UseGuards(AdminManagementGuard)
export class SellerApplicationController {
  constructor(private readonly applications: SellerApplicationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.user.read)
  @ApiZodOkResponse(SellerApplicationListDto)
  list(@Query() query: SellerApplicationQueryDto) {
    return this.applications.list(query.status);
  }

  @Post(':id/approve')
  @RequirePermissions(PERMISSIONS.user.update)
  @ApiZodBody(ApproveSellerApplicationDto)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveSellerApplicationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.applications.approve(id, user.sub, dto.note);
  }

  @Post(':id/reject')
  @RequirePermissions(PERMISSIONS.user.update)
  @ApiZodBody(RejectSellerApplicationDto)
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectSellerApplicationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.applications.reject(id, user.sub, dto.reason);
  }
}
