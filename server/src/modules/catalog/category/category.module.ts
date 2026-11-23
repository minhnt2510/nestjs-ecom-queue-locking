import { Module } from '@nestjs/common';
import { CategoryController } from './category.controller.js';
import { CategoryService } from './category.service.js';
import { AdminCategoryAttributeController } from './admin-category-attribute.controller.js';
import { AdminCategoryAttributeService } from './admin-category-attribute.service.js';
import { BrandController } from './brand/brand.controller.js';
import { BrandService } from './brand/brand.service.js';

/** Danh mục, thuộc tính theo danh mục và thương hiệu. */
@Module({
  controllers: [
    CategoryController,
    AdminCategoryAttributeController,
    BrandController,
  ],
  providers: [CategoryService, AdminCategoryAttributeService, BrandService],
})
export class CategoryModule {}
