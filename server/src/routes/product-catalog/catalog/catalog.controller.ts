import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes } from '@nestjs/swagger';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { z } from 'zod';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { CatalogAutomationService } from './catalog-automation.service.js';
import { CatalogExcelService } from './catalog-excel.service.js';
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
  MySubscriptionsDto,
  MySubscriptionsQueryDto,
  ProductAttributeDto,
  SaveProductAttributesDto,
  StockSubscriptionDto,
} from './dto/catalog.dto.js';

const XLSX_UPLOAD = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
};

function requireXlsx(file?: Express.Multer.File) {
  if (!file?.buffer?.length)
    throw new BadRequestException('Chọn file .xlsx để nhập.');
  if (!/\.xlsx$/i.test(file.originalname ?? ''))
    throw new BadRequestException('Chỉ nhận file .xlsx.');
  return file.buffer;
}

const ImportPreviewSchema = z.object({
  rows: z.array(
    z.object({
      row: z.number(),
      kind: z.enum(['UPDATE', 'CREATE', 'ERROR']),
      ok: z.boolean(),
      label: z.string(),
      errors: z.array(z.string()),
      changes: z.array(z.string()),
    }),
  ),
  valid: z.boolean(),
  updates: z.number(),
  creates: z.number(),
  errors: z.number(),
});
const ImportApplySchema = z.object({
  updated: z.number(),
  created: z.number(),
  createdProductIds: z.array(z.number()),
});

/** Catalog quy mô lớn của shop (GĐ5). */
@ApiTags('seller-catalog')
@Controller('seller/catalog')
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly automation: CatalogAutomationService,
    private readonly excel: CatalogExcelService,
  ) {}

  // ---------- GĐ5.1–5.2: Excel ----------

  private sendXlsx(res: Response, name: string, data: Buffer) {
    res
      .set({
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'private, no-store',
      })
      .send(data);
  }

  @Get('export.xlsx')
  @RequirePermissions(PERMISSIONS.product.read)
  async export(@CurrentUser() user: AuthUser, @Res() res: Response) {
    const day = new Date().toISOString().slice(0, 10);
    this.sendXlsx(
      res,
      `catalog-${day}.xlsx`,
      await this.excel.export(user.shopId),
    );
  }

  @Get('import/template.xlsx')
  @RequirePermissions(PERMISSIONS.product.read)
  async template(@Res() res: Response) {
    this.sendXlsx(res, 'mau-nhap-catalog.xlsx', await this.excel.template());
  }

  @Post('import/preview')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', XLSX_UPLOAD))
  @ApiZodOkResponse(ImportPreviewSchema)
  importPreview(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.excel.preview(user.shopId, requireXlsx(file));
  }

  @Post('import/report')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', XLSX_UPLOAD))
  async importReport(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    this.sendXlsx(
      res,
      'ket-qua-nhap-catalog.xlsx',
      await this.excel.report(user.shopId, requireXlsx(file)),
    );
  }

  @Post('import/apply')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', XLSX_UPLOAD))
  @ApiZodOkResponse(ImportApplySchema)
  importApply(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.excel.apply(user.shopId, user.sub, requireXlsx(file));
  }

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

/** GĐ5.9: "Báo khi có hàng" của người mua. */
@ApiTags('stock-subscriptions')
@Controller('stock-subscriptions')
export class StockSubscriptionController {
  constructor(private readonly automation: CatalogAutomationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.wishlist.read)
  @ApiZodOkResponse(MySubscriptionsDto)
  async mine(
    @CurrentUser() user: AuthUser,
    @Query() q: MySubscriptionsQueryDto,
  ) {
    return {
      skuIds: await this.automation.mySubscriptions(
        user.sub,
        q.skuIds?.split(',').map(Number),
      ),
    };
  }

  @Post(':skuId')
  @RequirePermissions(PERMISSIONS.wishlist.create)
  @ApiZodOkResponse(StockSubscriptionDto)
  subscribe(
    @CurrentUser() user: AuthUser,
    @Param('skuId', ParseIntPipe) skuId: number,
  ) {
    return this.automation.subscribe(user.sub, skuId);
  }

  @Delete(':skuId')
  @RequirePermissions(PERMISSIONS.wishlist.delete)
  @ApiZodOkResponse(StockSubscriptionDto)
  unsubscribe(
    @CurrentUser() user: AuthUser,
    @Param('skuId', ParseIntPipe) skuId: number,
  ) {
    return this.automation.unsubscribe(user.sub, skuId);
  }
}
