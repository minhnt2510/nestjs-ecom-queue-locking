import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AnalyticsService } from './analytics.service.js';

@Module({
  controllers: [AnalyticsController, AdminDashboardController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
