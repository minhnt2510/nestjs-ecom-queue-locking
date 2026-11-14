import { Module } from '@nestjs/common';
import { HashingService } from '../auth/services/hashing.service.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';
import { SellerApplicationController } from './seller-application.controller.js';
import { SellerApplicationService } from './seller-application.service.js';

@Module({
  controllers: [UserController, SellerApplicationController],
  providers: [UserService, HashingService, SellerApplicationService],
})
export class UserModule {}
