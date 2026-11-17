import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminDashboardService } from './admin-dashboard.service.js';
import { AnalyticsService } from './analytics.service.js';

@Module({
  controllers: [AnalyticsController, AdminDashboardController],
  providers: [AnalyticsService, AdminDashboardService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
