import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { StudioService } from './studio.service.js';
import {
  jobInputSchema,
  actionSchema,
  StudioJobDto,
  StudioJobResponse,
  StudioJobsResponse,
  StudioAssetResponse,
  StudioAssetsResponse,
  StudioCapabilitiesResponse,
} from './studio.dto.js';

@ApiTags('seller studio')
@Controller('seller/studio')
export class StudioController {
  constructor(private readonly studio: StudioService) {}
  private page(value?: string) {
    const n = Number(value ?? 1);
    if (!Number.isInteger(n) || n < 1 || n > 10000)
      throw new BadRequestException('Trang không hợp lệ');
    return n;
  }
  @Get('capabilities')
  @ApiOkResponse({ type: StudioCapabilitiesResponse })
  async capabilities(@CurrentUser() user: AuthUser) {
    return this.studio.capabilities(await this.studio.owner(user));
  }
  @Post('assets')
  @ApiConsumes('multipart/form-data')
  @ApiOkResponse({ type: StudioAssetResponse })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'kind'],
      properties: {
        file: { type: 'string', format: 'binary' },
        kind: {
          type: 'string',
          enum: [
            'SOURCE',
            'BANNER_EXPORT',
            'PRODUCT_CUTOUT',
            'LOGO',
            'REVIEW_PREVIEW',
          ],
        },
        designId: { type: 'string', format: 'uuid' },
        designVersion: { type: 'integer' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 3 },
    }),
  )
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('kind') kind: string,
    @Body('designId') designId?: string,
    @Body('designVersion') designVersion?: string,
  ) {
    const shop = await this.studio.owner(user);
    if (
      !file ||
      ![
        'SOURCE',
        'BANNER_EXPORT',
        'PRODUCT_CUTOUT',
        'LOGO',
        'REVIEW_PREVIEW',
      ].includes(kind)
    )
      throw new BadRequestException('Cần ảnh và loại bản nháp hợp lệ');
    if (
      designId &&
      (!/^[0-9a-f-]{36}$/i.test(designId) ||
        !Number.isInteger(Number(designVersion)) ||
        Number(designVersion) < 1)
    )
      throw new BadRequestException('Phiên bản không hợp lệ');
    return this.studio.upload(
      shop,
      file.buffer,
      kind,
      designId,
      designVersion ? Number(designVersion) : undefined,
    );
  }
  @Get('assets')
  @ApiOkResponse({ type: StudioAssetsResponse })
  async assets(@CurrentUser() user: AuthUser, @Query('page') page?: string) {
    return this.studio.assets(await this.studio.owner(user), this.page(page));
  }
  @Get('assets/:id/file')
  async file(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const data = await this.studio.file(await this.studio.owner(user), id);
    res
      .set({
        'Content-Type': data.mime,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `inline; filename="studio-${id}.${data.mime === 'image/png' ? 'png' : 'webp'}"`,
      })
      .send(data.data);
  }
  @Delete('assets/:id')
  async delete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.studio.delete(await this.studio.owner(user), id);
  }
  @Post('jobs')
  @ApiBody({ type: StudioJobDto })
  @ApiOkResponse({ type: StudioJobResponse })
  async create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const shop = await this.studio.owner(user);
    const input = jobInputSchema.safeParse(body);
    if (!input.success)
      throw new BadRequestException('Yêu cầu Studio không hợp lệ');
    return this.studio.create(shop, input.data);
  }
  @Get('jobs')
  @ApiQuery({ name: 'action', required: false, enum: actionSchema.options })
  @ApiQuery({ name: 'page', required: false, type: String })
  @ApiOkResponse({ type: StudioJobsResponse })
  async jobs(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('action') action?: string,
  ) {
    if (action && !actionSchema.safeParse(action).success)
      throw new BadRequestException('Loại tác vụ không hợp lệ');
    return this.studio.list(
      await this.studio.owner(user),
      this.page(page),
      action,
    );
  }
  @Get('jobs/:id')
  @ApiOkResponse({ type: StudioJobResponse })
  async job(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.studio.get(await this.studio.owner(user), id);
  }
  @Post('jobs/:id/recover')
  @ApiOkResponse({ type: StudioJobResponse })
  async recover(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.studio.recover(await this.studio.owner(user), id);
  }
}
