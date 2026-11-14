import { Module, OnModuleInit } from '@nestjs/common';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { JobsController } from './jobs.controller.js';

@Module({ controllers: [JobsController] })
export class JobsModule implements OnModuleInit {
  constructor(private readonly jobs: JobRunnerService) {}

  onModuleInit() {
    // Dọn job đã xong quá 7 ngày, mỗi ngày một lần.
    this.jobs.registerRecurring('jobs:purge-finished', 86_400_000, async () => {
      await this.jobs.purgeFinished(7);
    });
  }
}
