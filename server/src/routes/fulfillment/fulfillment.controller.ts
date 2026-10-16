import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import { ApiZodBody, ApiZodOkResponse } from '../../shared/swagger/api-zod.decorators.js';
import {
  BulkOrderActionDto,
  BulkOrderResultDto,
  OperationMetricsDto,
  OperationMetricsQueryDto,
  PrintOrdersDto,
  PrintOrdersResponseDto,
} from './dto/fulfillment.dto.js';
import { FulfillmentService } from './fulfillment.service.js';

/** Trung tâm xử lý đơn của shop (GĐ4). */
@ApiTags('seller-fulfillment')
@Controller('seller/fulfillment')
export class FulfillmentController {
  constructor(private readonly fulfillment: FulfillmentService) {}

  @Post('bulk')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(BulkOrderActionDto)
  @ApiZodOkResponse(BulkOrderResultDto)
  bulk(@Body() dto: BulkOrderActionDto, @CurrentUser() user: AuthUser) {
    return this.fulfillment.bulk(dto, user.shopId, user.roleName);
  }

  @Post('print')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodBody(PrintOrdersDto)
  @ApiZodOkResponse(PrintOrdersResponseDto)
  print(@Body() dto: PrintOrdersDto, @CurrentUser() user: AuthUser) {
    return this.fulfillment.print(dto.orderIds, user.shopId, user.roleName);
  }

  @Get('metrics')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(OperationMetricsDto)
  metrics(@Query() query: OperationMetricsQueryDto, @CurrentUser() user: AuthUser) {
    return this.fulfillment.metrics(query.days, user.shopId, user.roleName);
  }
}
