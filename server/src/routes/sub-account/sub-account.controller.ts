import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  ForbiddenException,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ROLES } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../shared/swagger/api-zod.decorators.js';
import {
  CreateSubAccountDto,
  SubAccountResponseDto,
  UpdateSubAccountDto,
} from './dto/sub-account.dto.js';
import { SubAccountService } from './sub-account.service.js';
import { ZodSerializerDto } from 'nestjs-zod';

@ApiTags('seller-sub-accounts')
@Controller('seller/sub-accounts')
export class SubAccountController {
  constructor(private readonly subAccountService: SubAccountService) {}

  private checkMainSeller(user: AuthUser) {
    if (user.roleName !== ROLES.SELLER || user.sub !== user.shopId) {
      throw new ForbiddenException('Chỉ chủ shop mới có quyền quản lý tài khoản phụ');
    }
  }

  @Get()
  @ApiZodOkResponse(SubAccountResponseDto.schema.array())
  @ZodSerializerDto(SubAccountResponseDto)
  findAll(@CurrentUser() user: AuthUser) {
    this.checkMainSeller(user);
    // Only the main seller can manage sub-accounts (shopId === sub)
    return this.subAccountService.findAll(user.shopId);
  }

  @Get(':id')
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    this.checkMainSeller(user);
    return this.subAccountService.findOne(id, user.shopId);
  }

  @Post()
  @ApiZodBody(CreateSubAccountDto)
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  create(@Body() dto: CreateSubAccountDto, @CurrentUser() user: AuthUser) {
    this.checkMainSeller(user);
    return this.subAccountService.create(user.shopId, dto);
  }

  @Patch(':id')
  @ApiZodBody(UpdateSubAccountDto)
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSubAccountDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.checkMainSeller(user);
    return this.subAccountService.update(id, user.shopId, dto);
  }

  @Delete(':id')
  @ApiOkResponse({ description: 'Xóa tài khoản phụ' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    this.checkMainSeller(user);
    return this.subAccountService.remove(id, user.shopId);
  }
}
