import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from './config/config.module.js';
import { LanguageInterceptor } from './i18n/language.interceptor.js';
import { DomainEventsService } from './events/domain-events.service.js';
import { PermissionCacheService } from './guards/permission-cache.service.js';
import { MessageService } from './i18n/messages.js';
import { JobRunnerService } from './jobs/job-runner.service.js';
import { MailService } from './mail/mail.service.js';
import { PrismaService } from './prisma/prisma.service.js';

const providers = [
  DomainEventsService,
  PermissionCacheService,
  MessageService,
  JobRunnerService,
  MailService,
  PrismaService,
];

/** Hạ tầng toàn cục: cấu hình, Prisma, mail, i18n, hàng đợi job, sự kiện miền, cache quyền. */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    ...providers,
    { provide: APP_INTERCEPTOR, useClass: LanguageInterceptor },
  ],
  exports: [...providers, ConfigModule],
})
export class CoreModule {}
