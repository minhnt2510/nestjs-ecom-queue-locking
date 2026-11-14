import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  PERMISSIONS,
  ROLES,
} from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { DomainEventsService } from '../../../shared/events/domain-events.service.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { InventoryService } from '../../../shared/inventory/inventory.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';

const jobStatus = z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'DEAD']);

class JobListQueryDto extends createZodDto(
  z.object({
    status: jobStatus.optional(),
    type: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
  }),
) {}

const summarySchema = z.object({
  jobs: z.array(
    z.object({ type: z.string(), status: jobStatus, count: z.number() }),
  ),
  events: z.object({ pending: z.number(), failed: z.number() }),
  inventoryMismatches: z.number(),
});

const jobListSchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      type: z.string(),
      status: jobStatus,
      attempts: z.number(),
      maxAttempts: z.number(),
      runAt: z.coerce.string(),
      lastError: z.string().nullable(),
      dedupeKey: z.string().nullable(),
      finishedAt: z.coerce.string().nullable(),
      createdAt: z.coerce.string(),
    }),
  ),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

/** Màn admin "Công việc nền" (GĐ1.4). */
@ApiTags('manage-admin-jobs')
@Controller('manage/admin/jobs')
@RequirePermissions(PERMISSIONS.finance.manage)
export class JobsController {
  constructor(
    private readonly jobs: JobRunnerService,
    private readonly events: DomainEventsService,
    private readonly inventory: InventoryService,
  ) {}

  private admin(user: AuthUser) {
    if (user.roleName !== ROLES.ADMIN)
      throw new ForbiddenException('Chỉ Admin được xem công việc nền');
  }

  @Get('summary')
  @ApiZodOkResponse(summarySchema)
  async summary(@CurrentUser() user: AuthUser) {
    this.admin(user);
    const [jobs, events, mismatches] = await Promise.all([
      this.jobs.stats(),
      this.events.backlog(),
      this.inventory.reconcile(),
    ]);
    return { jobs, events, inventoryMismatches: mismatches.length };
  }

  @Get()
  @ApiZodOkResponse(jobListSchema)
  list(@CurrentUser() user: AuthUser, @Query() query: JobListQueryDto) {
    this.admin(user);
    return this.jobs.list(query);
  }

  @Post(':id/retry')
  @ApiZodOkResponse(z.object({ retried: z.boolean() }))
  retry(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    this.admin(user);
    return this.jobs.retry(id);
  }
}
