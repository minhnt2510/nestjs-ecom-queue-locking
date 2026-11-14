import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { ConfigService } from '../../../shared/config/config.service.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { StudioStorage } from './studio.storage.js';
import { StudioProvider, StudioProviderError } from './studio.provider.js';
import type { JobInput } from './studio.dto.js';
import sharp from 'sharp';
import { z } from 'zod';
import { StudioWorkspace } from './studio.workspace.js';
import {
  documentSchema,
  proposalSchema,
  analysisSchema,
  reviewSchema,
  applyOperations,
} from './studio.design.js';
import type {
  StudioAsset,
  StudioJob,
  Prisma,
} from '../../../../generated/prisma/client.js';

@Injectable()
export class StudioService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  private readonly logger = new Logger(StudioService.name);
  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService,
    private readonly storage: StudioStorage,
    private readonly provider: StudioProvider,
    private readonly workspace: StudioWorkspace,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 1000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async owner(user: AuthUser) {
    const current = await this.db.user.findUnique({
      where: { id: user.sub },
      include: { role: true },
    });
    if (
      !current ||
      current.deletedAt ||
      current.role.name !== 'SELLER' ||
      !current.role.isActive ||
      current.role.deletedAt ||
      current.status !== 'ACTIVE' ||
      current.parentSellerId !== null ||
      user.shopId !== current.id
    )
      throw new ForbiddenException('Studio chỉ dành cho Seller là chủ shop');
    return current.id;
  }
  private async budget() {
    const rows = await this.db.$queryRaw<
      { used: bigint }[]
    >`SELECT COALESCE(SUM(COALESCE("actualCostVnd", "estimatedVnd")),0)::bigint AS used FROM "StudioBudgetEntry" WHERE "releasedAt" IS NULL`;
    return Number(rows[0]?.used ?? 0);
  }
  private settings(action: string) {
    if (action === 'IMAGE_EDIT')
      return {
        key: this.config.get('KIE_IMAGE_EDIT_API_KEY'),
        cost: this.config.get('KIE_IMAGE_EDIT_ESTIMATED_REQUEST_VND'),
        model: this.config.get('KIE_IMAGE_EDIT_MODEL'),
        enabled: true,
      };
    if (action === 'GENERATE_BACKGROUND')
      return {
        key: this.config.get('CKEY_IMAGE_API_KEY'),
        cost: this.config.get('CKEY_IMAGE_ESTIMATED_REQUEST_VND'),
        model: this.config.get('CKEY_IMAGE_MODEL'),
        enabled: true,
      };
    if (action === 'ANALYZE' || action === 'REVIEW')
      return {
        key: this.config.get('CKEY_VISION_API_KEY'),
        cost: this.config.get('CKEY_VISION_ESTIMATED_REQUEST_VND'),
        model: this.config.get('CKEY_VISION_MODEL'),
        enabled: this.config.get('CKEY_VISION_VERIFIED'),
      };
    return {
      key: this.config.get('CKEY_TEXT_API_KEY'),
      cost: this.config.get('CKEY_TEXT_ESTIMATED_REQUEST_VND'),
      model: this.config.get('CKEY_TEXT_MODEL'),
      enabled: true,
    };
  }
  async capabilities(shopId: number) {
    const reserved = await this.budget();
    return {
      configured: !!this.config.get('CKEY_IMAGE_API_KEY')?.trim(),
      generation: true,
      editing:
        !!this.settings('IMAGE_EDIT').key?.trim() &&
        !!this.settings('IMAGE_EDIT').cost,
      editingReason:
        'Chỉnh ảnh gốc qua Kie.ai. Nếu chưa khả dụng, cần cấu hình key Kie.ai ở backend; text/chat vẫn dùng CKey.',
      editingModel: this.settings('IMAGE_EDIT').model,
      editingEstimatedVnd: this.settings('IMAGE_EDIT').cost ?? null,
      model: this.config.get('CKEY_IMAGE_MODEL'),
      estimatedRequestVnd: this.config.get('CKEY_IMAGE_ESTIMATED_REQUEST_VND'),
      budgetVnd: this.config.get('STUDIO_TEST_BUDGET_VND'),
      remainingEstimatedVnd: Math.max(
        0,
        this.config.get('STUDIO_TEST_BUDGET_VND') - reserved,
      ),
      shopId,
      text: {
        available:
          !!this.settings('LAYOUT').key?.trim() &&
          !!this.settings('LAYOUT').cost,
        model: this.settings('LAYOUT').model,
        estimatedVnd: this.settings('LAYOUT').cost ?? null,
      },
      vision: {
        available:
          !!this.settings('ANALYZE').key?.trim() &&
          !!this.settings('ANALYZE').cost &&
          this.settings('ANALYZE').enabled,
        verified: this.settings('ANALYZE').enabled,
        model: this.settings('ANALYZE').model,
        estimatedVnd: this.settings('ANALYZE').cost ?? null,
      },
      note: 'Ngân sách dự trù toàn Studio, không phải bảo đảm phí thực tế của CKey.',
    };
  }
  private assetView(asset: StudioAsset) {
    return {
      id: asset.id,
      kind: asset.kind,
      width: asset.width,
      height: asset.height,
      bytes: asset.bytes,
      mime: asset.mime,
      designId: asset.designId,
      designVersion: asset.designVersion,
      createdAt: asset.createdAt.toISOString(),
    };
  }
  async upload(
    shopId: number,
    file: Buffer,
    kind: string,
    designId?: string,
    designVersion?: number,
  ) {
    if (kind === 'REVIEW_PREVIEW' && !designId)
      throw new BadRequestException('Ảnh kiểm tra phải gắn với thiết kế');
    if (designId) {
      const design = await this.workspace.design(shopId, designId);
      if (designVersion !== design.version)
        throw new ConflictException('Thiết kế đã thay đổi');
      const meta = await sharp(file).metadata();
      const format = documentSchema.parse(design.document).format;
      const sizes = {
        square: [1024, 1024],
        landscape: [1536, 864],
        portrait: [1080, 1350],
      };
      if (
        meta.format !== 'png' ||
        meta.width !== sizes[format][0] ||
        meta.height !== sizes[format][1]
      )
        throw new BadRequestException('Bản xuất phải là PNG đúng khổ thiết kế');
    }
    const saved = await this.storage.save(file, kind);
    return this.assetView(
      await this.db.studioAsset.create({
        data: {
          ...saved,
          shopId,
          createdById: shopId,
          kind,
          designId,
          designVersion,
        },
      }),
    );
  }
  async asset(shopId: number, id: string) {
    const asset = await this.db.studioAsset.findFirst({
      where: { id, shopId, deletedAt: null },
    });
    if (!asset) throw new NotFoundException('Không tìm thấy bản nháp');
    return asset;
  }
  async file(shopId: number, id: string) {
    const asset = await this.asset(shopId, id);
    return { data: await this.storage.read(asset), mime: asset.mime };
  }
  async delete(shopId: number, id: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      await this.workspace.ownedAsset(shopId, id, tx);
      const references = await tx.studioAsset.findUnique({
        where: { id },
        select: {
          revisionLinks: { take: 1 },
          templateLinks: { where: { template: { deletedAt: null } }, take: 1 },
          brandKits: { take: 1 },
          sourceJobs: {
            where: { status: { in: ['QUEUED', 'RUNNING'] } },
            take: 1,
          },
        },
      });
      if (
        references &&
        (references.revisionLinks.length ||
          references.templateLinks.length ||
          references.brandKits.length ||
          references.sourceJobs.length)
      )
        throw new ConflictException(
          'Ảnh đang được thiết kế, mẫu hoặc tác vụ tham chiếu',
        );
      await tx.studioAsset.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
    return { deleted: true };
  }
  async assets(shopId: number, page: number) {
    const where = { shopId, deletedAt: null, kind: { not: 'REVIEW_PREVIEW' } };
    const [items, total] = await Promise.all([
      this.db.studioAsset.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * 12,
        take: 12,
      }),
      this.db.studioAsset.count({ where }),
    ]);
    return {
      items: items.map((x) => this.assetView(x)),
      total,
      page,
      limit: 12,
    };
  }
  async create(shopId: number, input: JobInput) {
    if (input.sourceAssetId) await this.asset(shopId, input.sourceAssetId);
    if (
      input.productId &&
      !(await this.db.product.findFirst({
        where: { id: input.productId, createdById: shopId, deletedAt: null },
      }))
    )
      throw new NotFoundException('Sản phẩm không thuộc shop');
    const hash = createHash('sha256')
      .update(JSON.stringify(input))
      .digest('hex');
    const job = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626002)::text`;
      const prior = await tx.studioJob.findUnique({
        where: { shopId_requestKey: { shopId, requestKey: input.requestKey } },
      });
      if (prior) {
        if (prior.payloadHash !== hash)
          throw new ConflictException(
            'Khóa gửi trùng đã dùng cho yêu cầu khác',
          );
        return prior;
      }
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      const design = input.designId
        ? await this.workspace.design(shopId, input.designId, tx)
        : null;
      if (
        !['GENERATE_BACKGROUND', 'IMAGE_EDIT'].includes(input.action) &&
        !design
      )
        throw new BadRequestException('Tác vụ yêu cầu thiết kế đã lưu');
      if (design && design.version !== input.designVersion)
        throw new ConflictException('Thiết kế đã thay đổi');
      const sourceAssetId =
        input.sourceAssetId ??
        (input.action === 'ANALYZE' ? design?.sourceAssetId : null);
      const source = sourceAssetId
        ? await this.workspace.ownedAsset(shopId, sourceAssetId, tx)
        : null;
      if (
        input.action === 'IMAGE_EDIT' &&
        (!source ||
          !['SOURCE', 'PRODUCT_CUTOUT', 'GENERATED', 'AI_EDIT_OUTPUT'].includes(
            source.kind,
          ))
      )
        throw new BadRequestException(
          'Cần ảnh sản phẩm thuộc shop để AI chỉnh trực tiếp',
        );
      if (
        input.action === 'ANALYZE' &&
        (!source || !['SOURCE', 'PRODUCT_CUTOUT'].includes(source.kind))
      )
        throw new BadRequestException('Chọn ảnh nguồn để phân tích');
      if (
        input.action === 'REVIEW' &&
        (!source ||
          source.kind !== 'REVIEW_PREVIEW' ||
          source.designId !== design?.id ||
          source.designVersion !== design?.version)
      )
        throw new BadRequestException('Ảnh kiểm tra không khớp phiên bản');
      const setting = this.settings(input.action);
      if (!setting.key?.trim() || !setting.cost || !setting.enabled)
        throw new ServiceUnavailableException(
          'Model chưa cấu hình dự trù phí hoặc chưa xác minh',
        );
      const used = await tx.$queryRaw<
        { used: bigint }[]
      >`SELECT COALESCE(SUM(COALESCE("actualCostVnd", "estimatedVnd")),0)::bigint AS used FROM "StudioBudgetEntry" WHERE "releasedAt" IS NULL`;
      const cost = setting.cost;
      if (
        Number(used[0]?.used ?? 0) + cost >
        this.config.get('STUDIO_TEST_BUDGET_VND')
      )
        throw new BadRequestException('Đã hết ngân sách dự trù Studio');
      const productId = input.productId ?? design?.productId;
      const product = productId
        ? await this.workspace.product(shopId, productId, tx)
        : null;
      const analysis = design
        ? await tx.studioJob.findFirst({
            where: {
              shopId,
              designId: design.id,
              action: 'ANALYZE',
              status: 'SUCCEEDED',
              sourceAssetId: design.sourceAssetId,
            },
            orderBy: { createdAt: 'desc' },
          })
        : null;
      return tx.studioJob.create({
        data: {
          shopId,
          createdById: shopId,
          ...input,
          sourceAssetId,
          productId,
          inputJson: {
            document: design?.document ?? null,
            product,
            brand: await this.workspace.brand(shopId, tx),
            analysis: analysis?.resultJson ?? null,
          } as Prisma.InputJsonValue,
          payloadHash: hash,
          model: setting.model,
          ledger: { create: { estimatedVnd: cost } },
        },
      });
    });
    return this.get(shopId, job.id);
  }
  private jobView(job: StudioJob) {
    return {
      id: job.id,
      action: job.action,
      designId: job.designId,
      designVersion: job.designVersion,
      resultJson: job.resultJson,
      usageJson: job.usageJson,
      actualCostVnd: job.actualCostVnd,
      providerRequestId: job.providerRequestId,
      type: job.type,
      style: job.style,
      prompt: job.prompt,
      sourceAssetId: job.sourceAssetId,
      resultAssetId: job.resultAssetId,
      status: job.status,
      errorCode: job.errorCode,
      model: job.model,
      productId: job.productId,
      createdAt: job.createdAt.toISOString(),
      finishedAt: job.finishedAt?.toISOString() ?? null,
    };
  }
  async get(shopId: number, id: string) {
    const job = await this.db.studioJob.findFirst({ where: { id, shopId } });
    if (!job) throw new NotFoundException('Không tìm thấy tác vụ');
    return this.jobView(job);
  }
  async recover(shopId: number, id: string) {
    return this.db.$transaction(
      async (tx) => {
        // Serialize recovery clicks without resubmitting the image generation.
        await tx.$queryRaw`SELECT id FROM "StudioJob" WHERE id = ${id} AND "shopId" = ${shopId} FOR UPDATE`;
        const job = await tx.studioJob.findFirst({ where: { id, shopId } });
        if (!job) throw new NotFoundException('Không tìm thấy tác vụ');
        if (job.status === 'SUCCEEDED') return this.jobView(job);
        if (
          job.status !== 'UNKNOWN' ||
          job.action !== 'IMAGE_EDIT' ||
          !job.providerRequestId
        )
          throw new BadRequestException(
            'Tác vụ này chưa có kết quả có thể kiểm tra lại',
          );
        let result: Awaited<ReturnType<StudioProvider['recoverEdit']>>;
        try {
          result = await this.provider.recoverEdit(job.providerRequestId);
        } catch (error) {
          throw new ServiceUnavailableException(
            error instanceof StudioProviderError &&
              error.code === 'KIE_TASK_PENDING'
              ? 'Ảnh vẫn đang được xử lý. Vui lòng kiểm tra lại sau.'
              : 'Chưa lấy được ảnh của tác vụ cũ. Không tạo yêu cầu ảnh mới.',
          );
        }
        const image = await this.storage.save(result.image, 'AI_EDIT_OUTPUT');
        const asset = await tx.studioAsset.create({
          data: {
            ...image,
            shopId,
            createdById: job.createdById,
            kind: 'AI_EDIT_OUTPUT',
          },
        });
        const saved = await tx.studioJob.update({
          where: { id },
          data: {
            status: 'SUCCEEDED',
            resultAssetId: asset.id,
            errorCode: null,
            usageJson: result.usage as Prisma.InputJsonValue,
            actualCostVnd: this.actualCost(result.usage),
            finishedAt: new Date(),
          },
        });
        await tx.studioBudgetEntry.update({
          where: { jobId: id },
          data: { actualCostVnd: this.actualCost(result.usage) },
        });
        return this.jobView(saved);
      },
      {
        timeout:
          this.config.get('KIE_IMAGE_EDIT_TIMEOUT_MS') +
          this.config.get('CKEY_IMAGE_TIMEOUT_MS') +
          30000,
      },
    );
  }
  async list(shopId: number, page: number, action?: string) {
    const where = { shopId, ...(action ? { action } : {}) };
    const [items, total] = await Promise.all([
      this.db.studioJob.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * 12,
        take: 12,
      }),
      this.db.studioJob.count({ where }),
    ]);
    return { items: items.map((x) => this.jobView(x)), total, page, limit: 12 };
  }
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      // The advisory lock spans the provider call. Another worker cannot reclaim an active call.
      await this.db.$transaction(
        async (tx) => {
          const locks = await tx.$queryRaw<
            { locked: boolean }[]
          >`SELECT pg_try_advisory_xact_lock(92626001) AS locked`;
          if (!locks[0]?.locked) return;
          await this.db.studioJob.updateMany({
            where: { status: 'RUNNING' },
            data: {
              status: 'UNKNOWN',
              errorCode: 'WORKER_INTERRUPTED',
              finishedAt: new Date(),
            },
          });
          const job = await this.db.studioJob.findFirst({
            where: { status: 'QUEUED' },
            orderBy: { createdAt: 'asc' },
          });
          if (!job) return;
          await this.db.studioJob.update({
            where: { id: job.id },
            data: { status: 'RUNNING', startedAt: new Date() },
          });
          let providerRequestId: string | undefined;
          let billed = false;
          let usage: Record<string, unknown> | undefined;
          try {
            await this.owner({
              sub: job.shopId,
              shopId: job.shopId,
            } as AuthUser);
            const setting = this.settings(job.action);
            if (!setting.key?.trim() || !setting.cost || !setting.enabled)
              throw new StudioProviderError('MODEL_UNAVAILABLE', false);
            if (job.productId)
              await this.workspace.product(job.shopId, job.productId);
            if (!['GENERATE_BACKGROUND', 'IMAGE_EDIT'].includes(job.action)) {
              const vision =
                job.action === 'ANALYZE' || job.action === 'REVIEW';
              let image: Buffer | undefined;
              if (vision) {
                if (!job.sourceAssetId)
                  throw new StudioProviderError('SOURCE_MISSING', false);
                image = await sharp(
                  await this.storage.read(
                    await this.asset(job.shopId, job.sourceAssetId),
                  ),
                )
                  .resize({
                    width: 1024,
                    height: 1024,
                    fit: 'inside',
                    withoutEnlargement: true,
                  })
                  .flatten({ background: '#ffffff' })
                  .jpeg({ quality: 85 })
                  .toBuffer();
              }
              const schema =
                job.action === 'ANALYZE'
                  ? analysisSchema
                  : job.action === 'REVIEW'
                    ? reviewSchema
                    : proposalSchema;
              const result = await this.provider.text(
                `Bạn là trợ lý thiết kế Studio. Chỉ trả một object JSON đúng schema, không markdown. Nhận xét tiếng Việt. Không suy đoán chứng nhận/thông số/giá, không sửa bên trong sản phẩm hoặc tạo thêm lớp. Chỉ đề xuất lớp cố định. Không tự gọi công cụ. Khi EDIT, layoutPreset là null; chỉ thay trường được yêu cầu. Schema: ${JSON.stringify(z.toJSONSchema(schema))}`,
                `Tác vụ: ${job.action}\nYêu cầu: ${job.prompt}\nNgữ cảnh đã xác nhận: ${JSON.stringify(job.inputJson)}`,
                vision,
                job.model,
                image,
              );
              billed = true;
              providerRequestId = result.requestId;
              usage = result.usage;
              let output: unknown;
              try {
                const parsed = schema.parse(result.result);
                if (job.action === 'LAYOUT' || job.action === 'EDIT') {
                  const context = job.inputJson as { document: unknown };
                  const proposal = proposalSchema.parse(parsed);
                  const previewDocument = await this.workspace.validate(
                    job.shopId,
                    applyOperations(
                      documentSchema.parse(context.document),
                      proposal,
                    ),
                    job.productId,
                    null,
                  );
                  output = { proposal, previewDocument };
                } else output = parsed;
              } catch {
                throw new StudioProviderError(
                  'INVALID_PROPOSAL_RESULT',
                  false,
                  providerRequestId,
                  true,
                  usage,
                );
              }
              await this.db.$transaction(async (save) => {
                await save.studioJob.update({
                  where: { id: job.id },
                  data: {
                    status: 'SUCCEEDED',
                    resultJson: output as Prisma.InputJsonValue,
                    usageJson: usage as Prisma.InputJsonValue | undefined,
                    actualCostVnd: this.actualCost(usage),
                    providerRequestId,
                    finishedAt: new Date(),
                  },
                });
                await save.studioBudgetEntry.update({
                  where: { jobId: job.id },
                  data: { actualCostVnd: this.actualCost(usage) },
                });
              });
              return;
            }
            const result =
              job.action === 'IMAGE_EDIT'
                ? await this.provider.edit(
                    job.prompt,
                    job.model,
                    await this.file(job.shopId, job.sourceAssetId!),
                  )
                : await this.provider.generate(
                    `Empty advertising background for compositing a real product later. No products, no text, no logos. Style: ${job.style}\n${job.prompt}`,
                    job.model,
                  );
            providerRequestId = result.requestId;
            billed = true;
            usage = result.usage;
            const resultKind =
              job.action === 'IMAGE_EDIT' ? 'AI_EDIT_OUTPUT' : 'GENERATED';
            const image = await this.storage.save(result.image, resultKind);
            await this.db.$transaction(async (save) => {
              const asset = await save.studioAsset.create({
                data: {
                  ...image,
                  shopId: job.shopId,
                  createdById: job.createdById,
                  kind: resultKind,
                },
              });
              await save.studioJob.update({
                where: { id: job.id },
                data: {
                  status: 'SUCCEEDED',
                  resultAssetId: asset.id,
                  providerRequestId: result.requestId,
                  usageJson: usage as Prisma.InputJsonValue | undefined,
                  actualCostVnd: this.actualCost(usage),
                  finishedAt: new Date(),
                },
              });
              await save.studioBudgetEntry.update({
                where: { jobId: job.id },
                data: { actualCostVnd: this.actualCost(usage) },
              });
            });
          } catch (error) {
            const uncertain =
              error instanceof StudioProviderError ? error.uncertain : billed;
            if (error instanceof StudioProviderError && error.usage)
              usage = error.usage;
            await this.db.$transaction(async (fail) => {
              await fail.studioJob.update({
                where: { id: job.id },
                data: {
                  status: uncertain ? 'UNKNOWN' : 'FAILED',
                  providerRequestId:
                    error instanceof StudioProviderError
                      ? error.requestId
                      : providerRequestId,
                  errorCode:
                    error instanceof StudioProviderError
                      ? error.code
                      : 'RESULT_SAVE_FAILED',
                  finishedAt: new Date(),
                  usageJson: usage as Prisma.InputJsonValue | undefined,
                  actualCostVnd: this.actualCost(usage),
                },
              });
              if (
                !uncertain &&
                !billed &&
                !(error instanceof StudioProviderError && error.billed)
              )
                await fail.studioBudgetEntry.update({
                  where: { jobId: job.id },
                  data: { releasedAt: new Date() },
                });
              else
                await fail.studioBudgetEntry.update({
                  where: { jobId: job.id },
                  data: { actualCostVnd: this.actualCost(usage) },
                });
            });
          }
        },
        {
          timeout:
            Math.max(
              this.config.get('CKEY_IMAGE_TIMEOUT_MS'),
              this.config.get('CKEY_TEXT_TIMEOUT_MS'),
              this.config.get('CKEY_VISION_TIMEOUT_MS'),
              this.config.get('KIE_IMAGE_EDIT_TIMEOUT_MS'),
            ) *
              3 +
            30000,
          maxWait: 5000,
        },
      );
    } catch {
      this.logger.warn(
        'Studio worker unavailable; queued jobs remain persisted.',
      );
    } finally {
      this.busy = false;
    }
  }
  private actualCost(usage?: Record<string, unknown>) {
    const cost = (usage?.x_ckey as { cost?: unknown } | undefined)?.cost;
    return typeof cost === 'number' &&
      Number.isInteger(cost) &&
      cost >= 0 &&
      cost <= 10000000
      ? cost
      : undefined;
  }
}
