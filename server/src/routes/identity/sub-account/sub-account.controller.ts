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
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  CreateSubAccountDto,
  SubAccountResponseDto,
  UpdateSubAccountDto,
} from './dto/sub-account.dto.js';
import { SubAccountService } from './sub-account.service.js';

@ApiTags('seller-sub-accounts')
@Controller('seller/sub-accounts')
export class SubAccountController {
  constructor(private readonly subAccountService: SubAccountService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.subAccount.read)
  @ApiZodOkResponse(SubAccountResponseDto.schema.array())
  @ZodSerializerDto([SubAccountResponseDto])
  findAll(@CurrentUser() user: AuthUser) {
    this.subAccountService.assertMainSeller(user);
    return this.subAccountService.findAll(user.shopId);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.subAccount.read)
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    this.subAccountService.assertMainSeller(user);
    return this.subAccountService.findOne(id, user.shopId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.subAccount.create)
  @ApiZodBody(CreateSubAccountDto)
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  create(@Body() dto: CreateSubAccountDto, @CurrentUser() user: AuthUser) {
    this.subAccountService.assertMainSeller(user);
    return this.subAccountService.create(user.shopId, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.subAccount.update)
  @ApiZodBody(UpdateSubAccountDto)
  @ApiZodOkResponse(SubAccountResponseDto)
  @ZodSerializerDto(SubAccountResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSubAccountDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.subAccountService.assertMainSeller(user);
    return this.subAccountService.update(id, user.shopId, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.subAccount.delete)
  @ApiOkResponse({ description: 'Xóa tài khoản phụ thành công' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    this.subAccountService.assertMainSeller(user);
    return this.subAccountService.remove(id, user.shopId);
  }
}
