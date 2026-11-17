import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  CampaignRegistrationDto,
  MyRegistrationsQueryDto,
  PublicCampaignDto,
  RegisterCampaignDto,
  SellerCampaignDto,
} from './dto/campaign.dto.js';
import { CampaignPublicService } from './campaign-public.service.js';
import { CampaignRegistrationService } from './campaign-registration.service.js';

/** Shop xem chiến dịch sàn và đăng ký SKU (GĐ6.3). API Admin tạo/duyệt: Codex (A5). */
@ApiTags('seller-campaigns')
@Controller('seller/campaigns')
@UseGuards(SellerRoleGuard)
export class SellerCampaignController {
  constructor(private readonly registrations: CampaignRegistrationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(SellerCampaignDto.schema.array())
  open(@CurrentUser() user: AuthUser) {
    return this.registrations.openForSeller(user.shopId);
  }

  @Get('registrations')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(CampaignRegistrationDto.schema.array())
  mine(@Query() query: MyRegistrationsQueryDto, @CurrentUser() user: AuthUser) {
    return this.registrations.myRegistrations(user.shopId, query.campaignId);
  }

  @Post(':id/registrations')
  @RequirePermissions(PERMISSIONS.promotion.create)
  @ApiZodBody(RegisterCampaignDto)
  @ApiZodOkResponse(CampaignRegistrationDto)
  register(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RegisterCampaignDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.registrations.register(id, dto, user.shopId);
  }

  @Post('registrations/:registrationId/withdraw')
  @RequirePermissions(PERMISSIONS.promotion.update)
  @ApiZodOkResponse(CampaignRegistrationDto)
  withdraw(
    @Param('registrationId', ParseIntPipe) registrationId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.registrations.withdraw(registrationId, user.shopId);
  }
}

/** Trang sự kiện `/events/<slug>` đọc chiến dịch đang chạy (GĐ6.5). */
@ApiTags('campaigns')
@Controller('campaigns')
export class PublicCampaignController {
  constructor(private readonly publicCampaigns: CampaignPublicService) {}

  @Get('by-slug/:slug')
  @IsPublic()
  @ApiZodOkResponse(PublicCampaignDto.schema.nullable())
  bySlug(@Param('slug') slug: string) {
    return this.publicCampaigns.publicBySlug(slug);
  }
}
