import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { ShippingService } from '../../../shared/shipping/shipping.service.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  AreaDto,
  CarrierEventDto,
  CarrierEventResultDto,
  ShipmentResponseDto,
  SimulateShipmentEventDto,
} from './dto/shipping.dto.js';
import { ShipmentService } from './shipment.service.js';

/** Danh mục 34 tỉnh/thành (GĐ3.1) — công khai cho form địa chỉ và checkout. */
@ApiTags('areas')
@Controller('areas')
export class AreaController {
  constructor(private readonly shipping: ShippingService) {}

  @Get()
  @IsPublic()
  @ApiZodOkResponse(AreaDto.schema.array())
  list() {
    return this.shipping.areas();
  }
}

/** Webhook hãng vận chuyển mô phỏng (GĐ3.7). Ký HMAC trong header `x-sim-signature`. */
@ApiTags('shipping-webhooks')
@Controller('shipping/webhooks')
export class ShippingWebhookController {
  constructor(private readonly shipments: ShipmentService) {}

  @Post('sim')
  @IsPublic()
  @HttpCode(200)
  @ApiZodBody(CarrierEventDto)
  @ApiZodOkResponse(CarrierEventResultDto)
  sim(
    @Body() dto: CarrierEventDto,
    @Headers('x-sim-signature') signature?: string,
  ) {
    return this.shipments.webhook(dto, signature);
  }
}

/** Vận đơn của đơn hàng phía shop (GĐ3.6, 3.8). */
@ApiTags('seller-shipments')
@Controller('seller/orders/:orderId/shipment')
export class SellerShipmentController {
  constructor(private readonly shipments: ShipmentService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ShipmentResponseDto.schema.nullable())
  find(
    @Param('orderId', ParseIntPipe) orderId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shipments.findForOrder(orderId, user.shopId, user.roleName);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodOkResponse(ShipmentResponseDto)
  create(
    @Param('orderId', ParseIntPipe) orderId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shipments.create(orderId, user.shopId, user.roleName);
  }

  @Delete()
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodOkResponse(ShipmentResponseDto)
  cancel(
    @Param('orderId', ParseIntPipe) orderId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shipments.cancel(orderId, user.shopId, user.roleName);
  }

  @Post('simulate')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(SimulateShipmentEventDto)
  @ApiZodOkResponse(ShipmentResponseDto)
  simulate(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: SimulateShipmentEventDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shipments.simulate(orderId, dto, user.shopId, user.roleName);
  }
}
