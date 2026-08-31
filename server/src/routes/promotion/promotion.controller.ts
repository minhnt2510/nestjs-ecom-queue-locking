import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../shared/swagger/api-zod.decorators.js';
import {
  CreatePromotionDto,
  PromotionResponseDto,
  UpdatePromotionDto,
} from './dto/promotion.dto.js';
import { PromotionService } from './promotion.service.js';

@ApiTags('manage promotions')
@Controller('manage/promotions')
export class PromotionController {
  constructor(private readonly promotionService: PromotionService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(PromotionResponseDto.schema.array())
  findAll(@CurrentUser() user: AuthUser) {
    return this.promotionService.findAll(user.shopId, user.roleName);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(PromotionResponseDto)
  @ZodSerializerDto(PromotionResponseDto)
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.promotionService.findOne(id, user.shopId, user.roleName);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.promotion.create)
  @ApiZodBody(CreatePromotionDto)
  @ApiZodOkResponse(PromotionResponseDto)
  @ZodSerializerDto(PromotionResponseDto)
  create(@Body() dto: CreatePromotionDto, @CurrentUser() user: AuthUser) {
    return this.promotionService.create(dto, user.shopId);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.promotion.update)
  @ApiZodBody(UpdatePromotionDto)
  @ApiZodOkResponse(PromotionResponseDto)
  @ZodSerializerDto(PromotionResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePromotionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.promotionService.update(id, dto, user.shopId, user.roleName);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.promotion.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) khuyến mãi' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.promotionService.remove(id, user.shopId, user.roleName);
  }
}
