import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import { SellerRoleGuard } from '../../shared/guards/seller-role.guard.js';
import { ApiZodBody, ApiZodOkResponse } from '../../shared/swagger/api-zod.decorators.js';
import {
  ApproveReturnDto,
  CreateReturnDto,
  DisputeReturnDto,
  ReceiveReturnDto,
  RejectReturnDto,
  ReturnDto,
  ReturnEligibilityDto,
  ReturnListQueryDto,
} from './dto/returns.dto.js';
import { ReturnsService } from './returns.service.js';

/** Người mua trả hàng một phần (GĐ8.2). */
@ApiTags('returns')
@Controller('returns')
export class BuyerReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get('orders/:orderId/eligibility')
  @ApiZodOkResponse(ReturnEligibilityDto)
  eligibility(@Param('orderId', ParseIntPipe) orderId: number, @CurrentUser() user: AuthUser) {
    return this.returns.eligibility(orderId, user.sub);
  }

  @Get()
  @ApiZodOkResponse(ReturnDto.schema.array())
  mine(@CurrentUser() user: AuthUser) {
    return this.returns.mine(user.sub);
  }

  @Post()
  @ApiZodBody(CreateReturnDto)
  @ApiZodOkResponse(ReturnDto)
  create(@Body() dto: CreateReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.create(user.sub, dto);
  }

  @Post(':id/cancel')
  @ApiZodOkResponse(ReturnDto)
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.returns.cancel(id, user.sub);
  }

  @Post(':id/shipped')
  @ApiZodOkResponse(ReturnDto)
  shipped(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.returns.markShipped(id, user.sub);
  }

  @Post(':id/dispute')
  @ApiZodBody(DisputeReturnDto)
  @ApiZodOkResponse(ReturnDto)
  dispute(@Param('id', ParseIntPipe) id: number, @Body() dto: DisputeReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.dispute(id, user.sub, dto.note);
  }
}

/** Shop xử lý trả hàng (GĐ8.3–8.4). */
@ApiTags('seller-returns')
@Controller('seller/returns')
@UseGuards(SellerRoleGuard)
export class SellerReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ReturnDto.schema.array())
  list(@Query() q: ReturnListQueryDto, @CurrentUser() user: AuthUser) {
    return this.returns.listForShop(user.shopId, q.status);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ReturnDto)
  detail(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.returns.detailForShop(id, user.shopId);
  }

  @Post(':id/approve')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(ApproveReturnDto)
  @ApiZodOkResponse(ReturnDto)
  approve(@Param('id', ParseIntPipe) id: number, @Body() dto: ApproveReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.approve(id, user.shopId, dto.note);
  }

  @Post(':id/reject')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(RejectReturnDto)
  @ApiZodOkResponse(ReturnDto)
  reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.reject(id, user.shopId, dto.reason);
  }

  @Post(':id/receive')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(ReceiveReturnDto)
  @ApiZodOkResponse(ReturnDto)
  receive(@Param('id', ParseIntPipe) id: number, @Body() dto: ReceiveReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.receive(id, user.shopId, user.sub, dto.items);
  }
}
