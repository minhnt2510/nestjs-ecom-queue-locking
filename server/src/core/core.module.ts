import { Global, Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DomainEventsService } from './events/domain-events.service.js';
import { MessageService } from './messages/messages.js';
import { JobRunnerService } from './jobs/job-runner.service.js';
import { MailService } from './mail/mail.service.js';
import { PrismaService } from './prisma/prisma.service.js';

const providers = [
  DomainEventsService,
  MessageService,
  JobRunnerService,
  MailService,
  PrismaService,
];

/** Hạ tầng toàn cục: cấu hình, Prisma, mail, thông báo, hàng đợi job, sự kiện miền. */
@Global()
@Module({
  imports: [ConfigModule],
  providers,
  exports: [...providers, ConfigModule],
})
export class CoreModule {}
