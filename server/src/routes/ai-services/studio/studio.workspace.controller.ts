import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { StudioService } from './studio.service.js';
import { StudioWorkspace } from './studio.workspace.js';
import {
  designInput,
  designPatch,
  versionInput,
  restoreInput,
  proposalInput,
  brandInput,
  templateInput,
  instantiateInput,
} from './studio.design.js';
import {
  StudioDesignCreateDto,
  StudioDesignPatchDto,
  StudioVersionDto,
  StudioRestoreDto,
  StudioApplyDto,
  StudioBrandDto,
  StudioTemplateCreateDto,
  StudioInstantiateDto,
  StudioDesignResponse,
  StudioDesignsResponse,
  StudioRevisionsResponse,
  StudioTemplateResponse,
  StudioTemplatesResponse,
  StudioProductsResponse,
  StudioDeletedResponse,
} from './studio.dto.js';

function parse<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const value = schema.safeParse(body);
  if (!value.success)
    throw new BadRequestException('Nội dung thiết kế không hợp lệ');
  return value.data;
}
function page(input?: string) {
  const p = Number(input ?? 1);
  if (!Number.isInteger(p) || p < 1 || p > 10000)
    throw new BadRequestException('Trang không hợp lệ');
  return p;
}
@ApiTags('seller studio workspace')
@Controller('seller/studio')
export class StudioWorkspaceController {
  constructor(
    private readonly studio: StudioService,
    private readonly workspace: StudioWorkspace,
  ) {}
  @Get('products')
  @ApiOkResponse({ type: StudioProductsResponse })
  async products(
    @CurrentUser() u: AuthUser,
    @Query('search') search?: string,
    @Query('page') p?: string,
  ) {
    if ((search?.length ?? 0) > 120)
      throw new BadRequestException('Tìm kiếm quá dài');
    return this.workspace.products(
      await this.studio.owner(u),
      search?.trim() ?? '',
      page(p),
    );
  }
  @Get('brand-kit')
  @ApiOkResponse({ type: StudioBrandDto })
  async brand(@CurrentUser() u: AuthUser) {
    return this.workspace.brand(await this.studio.owner(u));
  }
  @Put('brand-kit')
  @ApiBody({ type: StudioBrandDto })
  @ApiOkResponse({ type: StudioBrandDto })
  async saveBrand(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.workspace.saveBrand(
      await this.studio.owner(u),
      parse(brandInput, body),
    );
  }
  @Get('designs')
  @ApiOkResponse({ type: StudioDesignsResponse })
  async designs(@CurrentUser() u: AuthUser, @Query('page') p?: string) {
    return this.workspace.list(await this.studio.owner(u), page(p));
  }
  @Post('designs')
  @ApiBody({ type: StudioDesignCreateDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async create(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.workspace.save(
      await this.studio.owner(u),
      parse(designInput, body),
    );
  }
  @Get('designs/:id')
  @ApiOkResponse({ type: StudioDesignResponse })
  async design(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workspace.get(await this.studio.owner(u), id);
  }
  @Patch('designs/:id')
  @ApiBody({ type: StudioDesignPatchDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async save(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.workspace.save(
      await this.studio.owner(u),
      parse(designPatch, body),
      id,
    );
  }
  @Delete('designs/:id')
  @ApiOkResponse({ type: StudioDeletedResponse })
  async delete(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workspace.deleteDesign(await this.studio.owner(u), id);
  }
  @Get('designs/:id/revisions')
  @ApiOkResponse({ type: StudioRevisionsResponse })
  async revisions(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') p?: string,
  ) {
    return this.workspace.revisions(await this.studio.owner(u), id, page(p));
  }
  @Post('designs/:id/restore')
  @ApiBody({ type: StudioRestoreDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async restore(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const b = parse(restoreInput, body);
    return this.workspace.restore(
      await this.studio.owner(u),
      id,
      b.expectedVersion,
      b.revisionVersion,
    );
  }
  @Post('designs/:id/duplicate')
  @ApiBody({ type: StudioVersionDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async duplicate(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.workspace.duplicate(
      await this.studio.owner(u),
      id,
      parse(versionInput, body).expectedVersion,
    );
  }
  @Post('designs/:id/apply-proposal')
  @ApiBody({ type: StudioApplyDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async apply(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const b = parse(proposalInput, body);
    return this.workspace.applyProposal(
      await this.studio.owner(u),
      id,
      b.expectedVersion,
      b.jobId,
    );
  }
  @Get('templates')
  @ApiOkResponse({ type: StudioTemplatesResponse })
  async templates(@CurrentUser() u: AuthUser, @Query('page') p?: string) {
    return this.workspace.templates(await this.studio.owner(u), page(p));
  }
  @Post('templates')
  @ApiBody({ type: StudioTemplateCreateDto })
  @ApiOkResponse({ type: StudioTemplateResponse })
  async template(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    const b = parse(templateInput, body);
    return this.workspace.createTemplate(
      await this.studio.owner(u),
      b.designId,
      b.expectedVersion,
      b.name,
    );
  }
  @Delete('templates/:id')
  @ApiOkResponse({ type: StudioDeletedResponse })
  async deleteTemplate(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.workspace.deleteTemplate(await this.studio.owner(u), id);
  }
  @Post('templates/:id/instantiate')
  @ApiBody({ type: StudioInstantiateDto })
  @ApiOkResponse({ type: StudioDesignResponse })
  async instantiate(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const b = parse(instantiateInput, body);
    return this.workspace.instantiate(
      await this.studio.owner(u),
      id,
      b.name,
      b.productId,
    );
  }
}
