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
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../shared/swagger/api-zod.decorators.js';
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
  @ApiZodOkResponse(LanguageResponseDto)
  findAll() {
    return this.languageService.findAll();
  }

  @Post()
  @ApiZodBody(CreateLanguageDto)
  @ApiZodOkResponse(LanguageResponseDto)
  @ZodSerializerDto(LanguageResponseDto)
  create(@Body() dto: CreateLanguageDto, @CurrentUser() user: AuthUser) {
    return this.languageService.create(dto, user.sub);
  }

  @Patch(':id')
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
  @ApiOkResponse({ description: 'Xóa (soft delete) ngôn ngữ' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.languageService.remove(id, user.sub);
  }
}
