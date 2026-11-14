import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ZodSerializerInterceptor } from 'nestjs-zod';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { HashingService } from './services/hashing.service.js';
import { RolesService } from './services/roles.service.js';
import { TokenService } from './services/token.service.js';
import { OtpService } from './services/otp.service.js';
import { GoogleAuthService } from './services/google-auth.service.js';
import { TwoFactorService } from './services/two-factor.service.js';
import { CustomZodValidatePipe } from '../../../shared/pipe/custom-zod-validate.pipe.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';

@Module({
  imports: [
    NotificationModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'fallback-dev-secret',
      signOptions: {
        expiresIn: '15m',
      },
    }),
  ],

  controllers: [AuthController],

  providers: [
    AuthService,
    HashingService,
    TokenService,
    RolesService,
    OtpService,
    GoogleAuthService,
    TwoFactorService,

    // Custom Zod Validation Pipe - trả về lỗi có field + message
    {
      provide: APP_PIPE,
      useClass: CustomZodValidatePipe,
    },

    // Zod Serializer Interceptor - tự động strip field không có trong schema
    {
      provide: APP_INTERCEPTOR,
      useClass: ZodSerializerInterceptor,
    },
  ],

  exports: [AuthService, HashingService],
})
export class AuthModule {}
