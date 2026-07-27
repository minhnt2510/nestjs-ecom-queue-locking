import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { HashingService } from './services/hashing.service';
import { RolesService } from './services/roles.service';
import { TokenService } from './services/token.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env['JWT_SECRET'] ?? 'fallback-dev-secret',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, HashingService, TokenService, RolesService],
  exports: [AuthService],
})
export class AuthModule {}
