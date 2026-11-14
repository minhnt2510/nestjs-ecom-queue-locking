import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';
import { ProductListQueryDto } from './dto/product-query.dto.js';
import {
  ProductListResponseDto,
  ProductResponseDto,
} from './dto/product.dto.js';
import { ProductService } from './product.service.js';

@ApiTags('products')
@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @IsPublic()
  @Get()
  @ApiZodOkResponse(ProductListResponseDto)
  findAll(@Query() query: ProductListQueryDto) {
    return this.productService.findAllPublic(query);
  }

  @IsPublic()
  @Get(':id')
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.productService.findPublicById(id);
  }
}
