import { Global, Module } from '@nestjs/common';
import { PrismaService } from './services/prisma.service.js';
import { RefreshTokenRepository } from './repositories/refresh-token.repository.js';
import { RoleRepository } from './repositories/role.repository.js';
import { UserRepository } from './repositories/user.repository.js';

const sharedServices = [
  PrismaService,
  UserRepository,
  RoleRepository,
  RefreshTokenRepository,
];

@Global()
@Module({
  providers: sharedServices,
  exports: sharedServices,
})
export class SharedModule {}
