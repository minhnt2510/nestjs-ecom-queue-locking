import { Module } from '@nestjs/common';
import { HashingService } from '../auth/services/hashing.service.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

@Module({
  controllers: [UserController],
  providers: [UserService, HashingService],
})
export class UserModule {}
