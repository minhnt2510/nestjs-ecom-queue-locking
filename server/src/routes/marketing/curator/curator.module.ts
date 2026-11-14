import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  CuratorController,
  ManageCuratorController,
} from './curator.controller.js';
import { CuratorService } from './curator.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [CuratorController, ManageCuratorController],
  providers: [CuratorService],
})
export class CuratorModule {}
