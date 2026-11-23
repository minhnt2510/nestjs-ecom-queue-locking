import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../../core/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../../core/guards/auth.guard.js';
import { InventoryService } from '../../../../domain/inventory/inventory.service.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../../core/swagger/api-zod.decorators.js';
import {
  AdjustStockDto,
  AdjustStockResponseDto,
  InventoryHistoryQueryDto,
  InventoryListResponseDto,
  InventoryMovementListResponseDto,
  InventoryQueryDto,
} from './dto/inventory.dto.js';

/** Màn Kho của seller (GĐ1.8). */
@ApiTags('seller-inventory')
@Controller('seller/inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(InventoryListResponseDto)
  list(@CurrentUser() user: AuthUser, @Query() query: InventoryQueryDto) {
    return this.inventory.overview(user.shopId, {
      q: query.q,
      lowOnly: query.lowOnly === 'true',
      page: query.page,
      limit: query.limit,
    });
  }

  @Get(':skuId/movements')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(InventoryMovementListResponseDto)
  history(
    @CurrentUser() user: AuthUser,
    @Param('skuId', ParseIntPipe) skuId: number,
    @Query() query: InventoryHistoryQueryDto,
  ) {
    return this.inventory.history(user.shopId, skuId, query.page, query.limit);
  }

  @Patch(':skuId/stock')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(AdjustStockDto)
  @ApiZodOkResponse(AdjustStockResponseDto)
  adjust(
    @CurrentUser() user: AuthUser,
    @Param('skuId', ParseIntPipe) skuId: number,
    @Body() dto: AdjustStockDto,
  ) {
    return this.inventory.adjust(user.shopId, user.sub, { skuId, ...dto });
  }
}
