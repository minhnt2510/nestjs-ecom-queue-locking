import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
  ApiZodResponse,
} from '../../shared/swagger/api-zod.decorators.js';
import {
  overviewSchema,
  reportSchema,
  detailSchema,
  listSchema,
} from './insights.schema.js';
import { InsightsService } from './insights.service.js';

class ReportResponse extends createZodDto(reportSchema) {}
class ReportInput extends createZodDto(
  z
    .object({
      days: z.union([z.literal(7), z.literal(30)]),
      requestKey: z.string().uuid(),
      question: z.string().trim().min(3).max(1000).optional(),
      parentReportId: z.string().uuid().optional(),
    })
    .strict(),
) {}
class ActionInput extends createZodDto(
  z
    .object({
      status: z.enum(['TODO', 'DONE', 'SKIPPED']).optional(),
      accept: z.literal(true).optional(),
      step: z
        .object({ index: z.number().int().min(0).max(19), done: z.boolean() })
        .strict()
        .optional(),
      revision: z.number().int().nonnegative().optional(),
    })
    .strict()
    .refine(
      (v) =>
        [
          v.status !== undefined,
          v.accept !== undefined,
          v.step !== undefined,
        ].filter(Boolean).length === 1,
      'Chọn đúng một thao tác',
    ),
) {}
@ApiTags('seller insights')
@ApiBearerAuth()
@Controller('seller/insights')
export class InsightsController {
  constructor(private readonly service: InsightsService) {}
  @Get('overview')
  @ApiZodOkResponse(overviewSchema)
  async overview(@CurrentUser() user: AuthUser, @Query('days') days = '7') {
    return this.service.overview(
      await this.service.owner(user),
      this.service.days(days),
    );
  }
  @Post('reports')
  @ApiZodBody(ReportInput)
  @ApiZodResponse(201, ReportResponse)
  async create(@CurrentUser() user: AuthUser, @Body() input: ReportInput) {
    return this.service.create(await this.service.owner(user), input);
  }
  @Get('reports')
  @ApiZodOkResponse(listSchema)
  async list(@CurrentUser() user: AuthUser, @Query('page') page = '1') {
    return this.service.list(await this.service.owner(user), page);
  }
  @Get('reports/:id')
  @ApiZodOkResponse(detailSchema)
  async detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.detail(await this.service.owner(user), id);
  }
  @Patch('reports/:id/actions/:actionId')
  @ApiZodBody(ActionInput)
  @ApiZodOkResponse(detailSchema)
  async action(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('actionId') actionId: string,
    @Body() input: ActionInput,
  ) {
    return this.service.action(
      await this.service.owner(user),
      id,
      actionId,
      input,
    );
  }
}
@Module({ controllers: [InsightsController], providers: [InsightsService] })
export class InsightsModule {}
