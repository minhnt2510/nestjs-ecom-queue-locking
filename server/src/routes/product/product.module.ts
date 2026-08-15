import { Module } from '@nestjs/common';
import { ManageProductController } from './manage-product.controller.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';

@Module({
  controllers: [ProductController, ManageProductController],
  providers: [ProductService],
})
export class ProductModule {}
