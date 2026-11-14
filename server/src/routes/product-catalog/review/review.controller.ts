import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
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
  CreateReviewDto,
  MyReviewResponseDto,
  ReviewListResponseDto,
  ReviewResponseDto,
  ReviewSummaryDto,
} from './dto/review.dto.js';
import { ReviewSummaryService } from './review-summary.service.js';
import { ReviewService } from './review.service.js';

@ApiTags('reviews')
@Controller()
export class ReviewController {
  constructor(
    private readonly reviewService: ReviewService,
    private readonly reviewSummary: ReviewSummaryService,
  ) {}

  /** AI tóm tắt đánh giá ("Khách hàng nói gì"). Đánh giá đổi thì job nền viết lại, lượt xem không gọi AI. */
  @IsPublic()
  @Get('products/:productId/reviews/summary')
  @ApiZodOkResponse(ReviewSummaryDto)
  summary(@Param('productId', ParseIntPipe) productId: number) {
    return this.reviewSummary.getSummary(productId);
  }

  @IsPublic()
  @Get('products/:productId/reviews')
  @ApiZodOkResponse(ReviewListResponseDto)
  findByProduct(
    @Param('productId', ParseIntPipe) productId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reviewService.findByProduct(
      productId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 5,
    );
  }

  @Post('products/:productId/reviews')
  @RequirePermissions(PERMISSIONS.review.create)
  @ApiZodBody(CreateReviewDto)
  @ApiZodOkResponse(ReviewResponseDto)
  @ZodSerializerDto(ReviewResponseDto)
  create(
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: CreateReviewDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reviewService.create(productId, dto, user);
  }

  @Get('reviews/mine')
  @RequirePermissions(PERMISSIONS.review.read)
  @ApiZodOkResponse(MyReviewResponseDto.schema.array())
  findMine(@CurrentUser() user: AuthUser) {
    return this.reviewService.findMine(user.sub);
  }

  @Delete('reviews/:id')
  @RequirePermissions(PERMISSIONS.review.delete)
  @ApiZodOkResponse(MyReviewResponseDto)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.reviewService.remove(id, user);
  }
}
