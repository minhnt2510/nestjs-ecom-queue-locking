import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { ShopSettingsService } from './shop-settings.service.js';
import {
  ShopSettingsResponseDto,
  UpdateShopSettingsDto,
} from './dto/shop-settings.dto.js';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';

@ApiTags('shop-settings')
@Controller('shop-settings')
export class ShopSettingsController {
  constructor(private readonly shopSettingsService: ShopSettingsService) {}

  @Get('my-settings')
  @RequirePermissions(PERMISSIONS.product.read) // Tạm dùng quyền product read cho seller
  @ApiZodOkResponse(ShopSettingsResponseDto)
  @ZodSerializerDto(ShopSettingsResponseDto)
  getMySettings(@CurrentUser() user: AuthUser) {
    return this.shopSettingsService.getMySettings(user.shopId);
  }

  @Put('my-settings')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(UpdateShopSettingsDto)
  @ApiZodOkResponse(ShopSettingsResponseDto)
  @ZodSerializerDto(ShopSettingsResponseDto)
  updateMySettings(
    @Body() dto: UpdateShopSettingsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopSettingsService.updateMySettings(user.shopId, dto);
  }

  @Get('public/:sellerId')
  @ApiZodOkResponse(ShopSettingsResponseDto)
  @ZodSerializerDto(ShopSettingsResponseDto)
  getPublicSettings(@Param('sellerId', ParseIntPipe) sellerId: number) {
    return this.shopSettingsService.getPublicSettings(sellerId);
  }
}
