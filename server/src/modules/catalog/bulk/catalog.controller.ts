import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../core/swagger/api-zod.decorators.js';
import { CatalogAutomationService } from './catalog-automation.service.js';
import { CatalogService } from './catalog.service.js';
import {
  CatalogApplyDto,
  CatalogBulkProductDto,
  CatalogBulkProductResultDto,
  CatalogPreviewDto,
  CatalogProductListDto,
  CatalogProductQueryDto,
  CatalogSkuChangesDto,
  CatalogSkuListDto,
  CatalogSkuQueryDto,
  FilterableAttributeDto,
  ProductAttributeDto,
  SaveProductAttributesDto,
} from './dto/catalog.dto.js';

/** Catalog quy mô lớn của shop (GĐ5). */
@ApiTags('seller-catalog')
@Controller('seller/catalog')
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly automation: CatalogAutomationService,
  ) {}

  @Get('skus')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(CatalogSkuListDto)
  skus(@CurrentUser() user: AuthUser, @Query() q: CatalogSkuQueryDto) {
    return this.catalog.listSkus(user.shopId, {
      q: q.q,
      lowOnly: q.lowOnly === 'true',
      page: q.page,
      limit: q.limit,
    });
  }

  @Post('skus/preview')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(CatalogSkuChangesDto)
  @ApiZodOkResponse(CatalogPreviewDto)
  preview(@CurrentUser() user: AuthUser, @Body() dto: CatalogSkuChangesDto) {
    return this.catalog.preview(user.shopId, dto.changes);
  }

  @Post('skus/apply')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(CatalogSkuChangesDto)
  @ApiZodOkResponse(CatalogApplyDto)
  apply(@CurrentUser() user: AuthUser, @Body() dto: CatalogSkuChangesDto) {
    return this.catalog.apply(user.shopId, user.sub, dto.changes, dto.reason);
  }

  @Get('products')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(CatalogProductListDto)
  products(@CurrentUser() user: AuthUser, @Query() q: CatalogProductQueryDto) {
    return this.catalog.listProducts(user.shopId, q);
  }

  @Post('products/bulk')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(CatalogBulkProductDto)
  @ApiZodOkResponse(CatalogBulkProductResultDto)
  bulk(@CurrentUser() user: AuthUser, @Body() dto: CatalogBulkProductDto) {
    return this.catalog.bulkProducts(user.shopId, user.sub, dto);
  }

  /** GĐ5.5: thuộc tính áp cho sản phẩm theo danh mục, kèm giá trị. */
  @Get('products/:id/attributes')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductAttributeDto.schema.array())
  attributes(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.automation.productAttributes(user.shopId, id);
  }

  @Put('products/:id/attributes')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(SaveProductAttributesDto)
  @ApiZodOkResponse(ProductAttributeDto.schema.array())
  saveAttributes(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveProductAttributesDto,
  ) {
    return this.automation.saveProductAttributes(user.shopId, id, dto.values);
  }
}

/** GĐ5.5: thuộc tính lọc được của danh mục — công khai cho trang danh sách sản phẩm. */
@ApiTags('catalog')
@Controller('catalog')
export class PublicCatalogController {
  constructor(private readonly automation: CatalogAutomationService) {}

  @Get('categories/:id/attributes')
  @IsPublic()
  @ApiZodOkResponse(FilterableAttributeDto.schema.array())
  filters(@Param('id', ParseIntPipe) id: number) {
    return this.automation.filterableAttributes(id);
  }
}
