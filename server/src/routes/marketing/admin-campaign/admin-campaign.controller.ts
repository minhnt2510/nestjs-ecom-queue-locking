import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { AdminManagementGuard } from '../../identity/auth/guards/admin-management.guard.js';
import { CampaignService } from '../campaign/campaign.service.js';
import {
  CampaignListQueryDto,
  CampaignListResponseDto,
  CampaignRegistrationDto,
  CampaignResponseDto,
  CancelCampaignDto,
  CreateCampaignDto,
  ReviewRegistrationDto,
  UpdateCampaignDto,
} from '../campaign/dto/campaign.dto.js';
import { CampaignReviewService } from '../campaign/campaign-review.service.js';

class RegistrationFilterDto extends createZodDto(
  z
    .object({
      status: z
        .enum(['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED'])
        .optional(),
    })
    .strict(),
) {}

@ApiTags('admin-campaigns')
@Controller('manage/campaigns')
@UseGuards(AdminManagementGuard)
export class AdminCampaignController {
  constructor(
    private readonly campaigns: CampaignService,
    private readonly reviews: CampaignReviewService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(CampaignListResponseDto)
  list(@Query() query: CampaignListQueryDto) {
    return this.campaigns.list(query);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.promotion.create)
  @ApiZodBody(CreateCampaignDto)
  @ApiZodOkResponse(CampaignResponseDto)
  create(@Body() dto: CreateCampaignDto, @CurrentUser() user: AuthUser) {
    return this.campaigns.create(dto, user.sub);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(CampaignResponseDto)
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.campaigns.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.promotion.update)
  @ApiZodBody(UpdateCampaignDto)
  @ApiZodOkResponse(CampaignResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCampaignDto,
  ) {
    return this.campaigns.update(id, dto);
  }

  @Post(':id/publish')
  @RequirePermissions(PERMISSIONS.promotion.update)
  @ApiZodOkResponse(CampaignResponseDto)
  publish(@Param('id', ParseIntPipe) id: number) {
    return this.campaigns.publish(id);
  }

  @Post(':id/cancel')
  @RequirePermissions(PERMISSIONS.promotion.delete)
  @ApiZodBody(CancelCampaignDto)
  @ApiZodOkResponse(CampaignResponseDto)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelCampaignDto,
  ) {
    return this.campaigns.cancel(id, dto.reason);
  }

  @Get(':id/registrations')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(CampaignRegistrationDto.schema.array())
  async registrations(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: RegistrationFilterDto,
  ) {
    await this.campaigns.findOne(id);
    return this.campaigns.listRegistrations(id, query.status);
  }

  @Post('registrations/:registrationId/review')
  @RequirePermissions(PERMISSIONS.promotion.update)
  @ApiZodBody(ReviewRegistrationDto)
  @ApiZodOkResponse(CampaignRegistrationDto)
  review(
    @Param('registrationId', ParseIntPipe) id: number,
    @Body() dto: ReviewRegistrationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reviews.review(id, dto.decision, user.sub, dto.note);
  }
}
