import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  ManageReviewListResponseDto,
  ReviewReplyDto,
  ReviewResponseDto,
} from './dto/review.dto.js';
import { ReviewService } from './review.service.js';

@ApiTags('manage reviews')
@Controller('manage/reviews')
export class ManageReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.review.read)
  @ApiZodOkResponse(ManageReviewListResponseDto)
  @ZodSerializerDto(ManageReviewListResponseDto)
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reviewService.findAllManage(
      user.sub,
      user.roleName,
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }

  @Patch(':id/reply')
  @RequirePermissions(PERMISSIONS.review.reply)
  @ApiZodBody(ReviewReplyDto)
  @ApiZodOkResponse(ReviewResponseDto)
  @ZodSerializerDto(ReviewResponseDto)
  reply(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewReplyDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reviewService.reply(id, dto, user);
  }
}
