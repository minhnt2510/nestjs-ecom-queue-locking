import { Module } from '@nestjs/common';
import { SubAccountController } from './sub-account.controller.js';
import { SubAccountService } from './sub-account.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [SubAccountController],
  providers: [SubAccountService],
})
export class SubAccountModule {}
