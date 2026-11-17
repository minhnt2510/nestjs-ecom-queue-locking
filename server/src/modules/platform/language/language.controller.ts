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
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../core/swagger/api-zod.decorators.js';
import {
  CreateLanguageDto,
  LanguageResponseDto,
  UpdateLanguageDto,
} from './dto/language.dto.js';
import { LanguageService } from './language.service.js';

@ApiTags('languages')
@Controller('languages')
export class LanguageController {
  constructor(private readonly languageService: LanguageService) {}

  @IsPublic()
  @Get()
  @ApiZodOkResponse(LanguageResponseDto.schema.array())
  findAll() {
    return this.languageService.findAll();
  }

  @Post()
  @RequirePermissions(PERMISSIONS.language.create)
  @ApiZodBody(CreateLanguageDto)
  @ApiZodOkResponse(LanguageResponseDto)
  @ZodSerializerDto(LanguageResponseDto)
  create(@Body() dto: CreateLanguageDto, @CurrentUser() user: AuthUser) {
    return this.languageService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.language.update)
  @ApiZodBody(UpdateLanguageDto)
  @ApiZodOkResponse(LanguageResponseDto)
  @ZodSerializerDto(LanguageResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLanguageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.languageService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.language.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) ngôn ngữ' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.languageService.remove(id, user.sub);
  }
}
