import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsPublic } from '../../../../core/decorators/is-public.decorator.js';
import {
  RateLimit,
  RateLimitGuard,
} from '../../../../core/guards/rate-limit.guard.js';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../../core/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../../core/swagger/api-zod.decorators.js';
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
  metrics(
    @Query() query: OperationMetricsQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.fulfillment.metrics(query.days, user.shopId, user.roleName);
  }
}

/** Công khai: quét QR trên nhãn vận đơn để xác minh đơn hàng (che thông tin cá nhân người nhận). */
@ApiTags('order-verify')
@Controller('public/orders')
@UseGuards(RateLimitGuard)
export class OrderVerifyController {
  constructor(private readonly fulfillment: FulfillmentService) {}

  @IsPublic()
  @Get(':id/verify')
  @RateLimit({ limit: 30, windowSec: 60 })
  verify(@Param('id', ParseIntPipe) id: number, @Query('c') code: string) {
    return this.fulfillment.verify(id, code ?? '');
  }
}
