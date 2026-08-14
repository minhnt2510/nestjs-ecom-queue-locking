import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { SharedModule } from './shared/shared.module.js';
import { AuthGuard } from './shared/guards/auth.guard.js';
import { AuthModule } from './routes/auth/auth.module.js';
import { LanguageModule } from './routes/language/language.module.js';

@Module({
  imports: [SharedModule, AuthModule, LanguageModule],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule {}
