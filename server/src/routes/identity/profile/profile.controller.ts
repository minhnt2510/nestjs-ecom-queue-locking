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
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  ProfileResponseDto,
  ShopSettingsDto,
  ShopSettingsResponseDto,
  UpdateProfileDto,
  UpsertUserTranslationDto,
  UserTranslationResponseDto,
} from './dto/profile.dto.js';
import { ProfileService } from './profile.service.js';

@ApiTags('profile')
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiZodOkResponse(ProfileResponseDto)
  @ZodSerializerDto(ProfileResponseDto)
  getProfile(@CurrentUser() user: AuthUser) {
    return this.profileService.getProfile(user.sub);
  }

  @Put()
  @ApiZodBody(UpdateProfileDto)
  @ApiZodOkResponse(ProfileResponseDto)
  @ZodSerializerDto(ProfileResponseDto)
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profileService.updateProfile(user.sub, dto);
  }

  @Get('translations')
  @ApiZodOkResponse(UserTranslationResponseDto)
  getTranslations(@CurrentUser() user: AuthUser) {
    return this.profileService.getTranslations(user.sub);
  }

  @Put('translations/:languageId')
  @ApiZodBody(UpsertUserTranslationDto)
  @ApiZodOkResponse(UserTranslationResponseDto)
  @ZodSerializerDto(UserTranslationResponseDto)
  upsertTranslation(
    @CurrentUser() user: AuthUser,
    @Param('languageId', ParseIntPipe) languageId: number,
    @Body() dto: UpsertUserTranslationDto,
  ) {
    return this.profileService.upsertTranslation(user.sub, languageId, dto);
  }

  @Get('shop-settings')
  @ApiZodOkResponse(ShopSettingsResponseDto)
  @ZodSerializerDto(ShopSettingsResponseDto)
  getShopSettings(@CurrentUser() user: AuthUser) {
    return this.profileService.getShopSettings(user.sub);
  }

  @Put('shop-settings')
  @ApiZodBody(ShopSettingsDto)
  @ApiZodOkResponse(ShopSettingsResponseDto)
  @ZodSerializerDto(ShopSettingsResponseDto)
  updateShopSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: ShopSettingsDto,
  ) {
    return this.profileService.updateShopSettings(user.sub, dto);
  }
}
