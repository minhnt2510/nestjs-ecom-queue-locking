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
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../../core/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../../core/swagger/api-zod.decorators.js';
import { AddressService } from './address.service.js';
import {
  AddressResponseDto,
  CreateAddressDto,
  UpdateAddressDto,
} from './dto/address.dto.js';

@ApiTags('addresses')
@Controller('addresses')
export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.address.read)
  @ApiZodOkResponse(AddressResponseDto.schema.array())
  findAll(@CurrentUser() user: AuthUser) {
    return this.addressService.findAll(user.sub);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.address.create)
  @ApiZodBody(CreateAddressDto)
  @ApiZodOkResponse(AddressResponseDto)
  create(@Body() dto: CreateAddressDto, @CurrentUser() user: AuthUser) {
    return this.addressService.create(user.sub, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.address.update)
  @ApiZodBody(UpdateAddressDto)
  @ApiZodOkResponse(AddressResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAddressDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.addressService.update(id, user.sub, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.address.delete)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.addressService.remove(id, user.sub);
  }
}
