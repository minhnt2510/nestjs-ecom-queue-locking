import { Module } from '@nestjs/common';
import { CategoryController } from './category.controller.js';
import { CategoryService } from './category.service.js';
import { AdminCategoryAttributeController } from './admin-category-attribute.controller.js';
import { AdminCategoryAttributeService } from './admin-category-attribute.service.js';

@Module({
  controllers: [CategoryController, AdminCategoryAttributeController],
  providers: [CategoryService, AdminCategoryAttributeService],
})
export class CategoryModule {}
