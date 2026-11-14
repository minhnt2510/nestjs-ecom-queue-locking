import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  BuyerCancelOrderDto,
  CreateOrderDto,
  CreateOrderResponseDto,
  ManageOrderListResponseDto,
  ManageOrderQueryDto,
  OrderResponseDto,
  UpdateOrderStatusDto,
  SellerUpdateOrderDto,
} from './dto/order.dto.js';
import { OrderService } from './order.service.js';

@ApiTags('orders-buyer')
@Controller('buyer/orders')
export class BuyerOrderController {
  constructor(private readonly orderService: OrderService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(OrderResponseDto.schema.array())
  findAll(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.orderService.findAll(user.sub, status);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(OrderResponseDto)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.findOne(id, user.sub);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.order.create)
  @ApiZodBody(CreateOrderDto)
  @ApiZodOkResponse(CreateOrderResponseDto)
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orderService.create(dto, user.sub);
  }

  @Post(':id/cancel')
  @RequirePermissions(PERMISSIONS.order.cancel)
  @ApiZodBody(BuyerCancelOrderDto)
  @ApiZodOkResponse(OrderResponseDto)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BuyerCancelOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.cancel(id, user.sub, dto);
  }

  @Post(':id/confirm-received')
  @RequirePermissions(PERMISSIONS.order.read) // Assuming buyer who can read can confirm
  @ApiZodOkResponse(OrderResponseDto)
  confirmReceived(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.confirmReceived(id, user.sub);
  }
}

@ApiTags('orders-seller')
@Controller('seller/orders')
export class SellerOrderController {
  constructor(private readonly orderService: OrderService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(OrderResponseDto.schema.array())
  findAllManage(@CurrentUser() user: AuthUser) {
    return this.orderService.findAllManage(user.shopId, user.roleName);
  }

  /** Danh sách có lọc trạng thái, tìm kiếm, khoảng ngày, phân trang và số đếm theo trạng thái. */
  @Get('search')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ManageOrderListResponseDto)
  search(@CurrentUser() user: AuthUser, @Query() query: ManageOrderQueryDto) {
    return this.orderService.searchManage(user.shopId, user.roleName, query);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(OrderResponseDto)
  findOneManage(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.findOneManage(id, user.shopId, user.roleName);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(UpdateOrderStatusDto)
  @ApiZodOkResponse(OrderResponseDto)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.updateStatus(id, dto, user.shopId, user.roleName);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodBody(SellerUpdateOrderDto)
  @ApiZodOkResponse(OrderResponseDto)
  updateOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SellerUpdateOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orderService.updateOrder(id, dto, user.shopId, user.roleName);
  }
}
