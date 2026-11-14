import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  BroadcastDto,
  CreateBroadcastDto,
  CustomerListDto,
  CustomerProfileDto,
  CustomerQueryDto,
} from './dto/customers.dto.js';
import { CustomersService } from './customers.service.js';

/** Khách hàng của shop (GĐ7.1–7.4). */
@ApiTags('seller-customers')
@Controller('seller')
@UseGuards(SellerRoleGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get('customers')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(CustomerListDto)
  list(@Query() query: CustomerQueryDto, @CurrentUser() user: AuthUser) {
    return this.customers.list(user.shopId, query);
  }

  @Get('customers/:userId')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(CustomerProfileDto)
  profile(
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customers.profile(user.shopId, userId);
  }

  @Get('broadcasts')
  @RequirePermissions(PERMISSIONS.promotion.read)
  @ApiZodOkResponse(BroadcastDto.schema.array())
  broadcasts(@CurrentUser() user: AuthUser) {
    return this.customers.listBroadcasts(user.shopId);
  }

  @Post('broadcasts')
  @RequirePermissions(PERMISSIONS.promotion.create)
  @ApiZodBody(CreateBroadcastDto)
  @ApiZodOkResponse(BroadcastDto)
  createBroadcast(
    @Body() dto: CreateBroadcastDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customers.createBroadcast(user.shopId, dto, user.sub);
  }
}
