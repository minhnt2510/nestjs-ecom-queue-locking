import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  assetIds,
  documentSchema,
  type StudioDocument,
  applyOperations,
  proposalSchema,
} from './studio.design.js';
import type { Prisma } from '../../../../generated/prisma/client.js';
type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class StudioWorkspace {
  constructor(private readonly db: PrismaService) {}
  async design(shopId: number, id: string, db: Db = this.db) {
    const item = await db.studioDesign.findFirst({
      where: { id, shopId, deletedAt: null },
    });
    if (!item) throw new NotFoundException('Không tìm thấy thiết kế');
    return item;
  }
  async ownedAsset(shopId: number, id: string, db: Db = this.db) {
    const item = await db.studioAsset.findFirst({
      where: { id, shopId, deletedAt: null },
    });
    if (!item) throw new NotFoundException('Ảnh không thuộc shop hoặc đã xóa');
    return item;
  }
  async product(shopId: number, id: number, db: Db = this.db) {
    const item = await db.product.findFirst({
      where: { id, createdById: shopId, deletedAt: null },
      select: {
        id: true,
        sku: true,
        basePrice: true,
        translations: {
          where: { deletedAt: null },
          take: 1,
          orderBy: { id: 'asc' },
          select: { name: true, description: true },
        },
      },
    });
    if (!item) throw new NotFoundException('Sản phẩm không thuộc shop');
    return {
      id: item.id,
      sku: item.sku,
      basePrice: item.basePrice,
      name: item.translations[0]?.name ?? item.sku,
      description: item.translations[0]?.description.slice(0, 2000) ?? '',
    };
  }
  async products(shopId: number, search: string, page: number) {
    const where = {
      createdById: shopId,
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { sku: { contains: search, mode: 'insensitive' as const } },
              {
                translations: {
                  some: {
                    deletedAt: null,
                    name: { contains: search, mode: 'insensitive' as const },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.db.product.findMany({
        where,
        orderBy: { id: 'desc' },
        take: 12,
        skip: (page - 1) * 12,
        select: {
          id: true,
          sku: true,
          basePrice: true,
          translations: {
            where: { deletedAt: null },
            take: 1,
            select: { name: true },
          },
        },
      }),
      this.db.product.count({ where }),
    ]);
    return {
      items: items.map((p) => ({
        id: p.id,
        sku: p.sku,
        basePrice: p.basePrice,
        name: p.translations[0]?.name ?? p.sku,
      })),
      total,
      page,
      limit: 12,
    };
  }
  async validate(
    shopId: number,
    doc: StudioDocument,
    productId?: number | null,
    sourceAssetId?: string | null,
    db: Db = this.db,
  ) {
    if (productId) await this.product(shopId, productId, db);
    const images = await Promise.all(
      assetIds(doc, sourceAssetId).map((id) => this.ownedAsset(shopId, id, db)),
    );
    const cutout = images.find((x) => x.id === doc.layers.product.assetId);
    if (cutout && cutout.kind !== 'PRODUCT_CUTOUT')
      throw new BadRequestException('Lớp sản phẩm cần PNG đã tách nền');
    const logo = images.find((x) => x.id === doc.layers.logo.assetId);
    if (logo && logo.kind !== 'LOGO')
      throw new BadRequestException('Lớp logo cần tài sản logo');
    const background = images.find((x) => x.id === doc.background.assetId);
    if (background && !['GENERATED', 'SOURCE'].includes(background.kind))
      throw new BadRequestException('Ảnh không dùng được làm nền');
    const source = images.find((x) => x.id === sourceAssetId);
    if (source && !['SOURCE', 'PRODUCT_CUTOUT'].includes(source.kind))
      throw new BadRequestException('Ảnh nguồn không hợp lệ');
    const [w, h] =
      doc.format === 'landscape'
        ? [1536, 864]
        : doc.format === 'portrait'
          ? [1080, 1350]
          : [1024, 1024];
    for (const layer of [doc.layers.product, doc.layers.logo]) {
      const image = images.find((x) => x.id === layer.assetId);
      if (image)
        layer.height = Math.min(
          2,
          Math.max(0.01, (layer.width * w * image.height) / image.width / h),
        );
    }
    return documentSchema.parse(doc);
  }
  view(item: {
    id: string;
    name: string;
    productId: number | null;
    sourceAssetId: string | null;
    version: number;
    document: unknown;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...item,
      document: documentSchema.parse(item.document),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }
  async get(shopId: number, id: string) {
    return this.view(await this.design(shopId, id));
  }
  async list(shopId: number, page: number) {
    const where = { shopId, deletedAt: null };
    const [items, total] = await Promise.all([
      this.db.studioDesign.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: 12,
        skip: (page - 1) * 12,
      }),
      this.db.studioDesign.count({ where }),
    ]);
    return { items: items.map((x) => this.view(x)), total, page, limit: 12 };
  }
  async save(
    shopId: number,
    input: {
      name: string;
      productId: number | null;
      sourceAssetId: string | null;
      document: StudioDocument;
      expectedVersion?: number;
    },
    id?: string,
    source = 'MANUAL',
  ) {
    const result = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      const prior = id ? await this.design(shopId, id, tx) : undefined;
      if (prior && prior.version !== input.expectedVersion)
        throw new ConflictException(
          'Thiết kế đã thay đổi ở nơi khác. Mở lại bản mới trước khi lưu.',
        );
      const document = await this.validate(
        shopId,
        structuredClone(input.document),
        input.productId,
        input.sourceAssetId,
        tx,
      );
      if (
        prior &&
        (['title', 'description', 'offer'].some(
          (key) =>
            documentSchema.parse(prior.document).layers[
              key as 'title' | 'description' | 'offer'
            ].text !==
            document.layers[key as 'title' | 'description' | 'offer'].text,
        ) ||
          prior.productId !== input.productId)
      )
        document.offerConfirmed = false;
      const version = (prior?.version ?? 0) + 1;
      const data = {
        name: input.name,
        productId: input.productId,
        sourceAssetId: input.sourceAssetId,
        document,
        version,
      };
      const design = id
        ? await tx.studioDesign.update({ where: { id }, data })
        : await tx.studioDesign.create({ data: { ...data, shopId } });
      await tx.studioDesignRevision.create({
        data: {
          ...data,
          designId: design.id,
          source,
          assets: {
            create: assetIds(document, input.sourceAssetId).map((assetId) => ({
              assetId,
            })),
          },
        },
      });
      return design;
    });
    return this.view(result);
  }
  async revisions(shopId: number, id: string, page: number) {
    await this.design(shopId, id);
    const where = { designId: id };
    const [items, total] = await Promise.all([
      this.db.studioDesignRevision.findMany({
        where,
        orderBy: { version: 'desc' },
        take: 12,
        skip: (page - 1) * 12,
      }),
      this.db.studioDesignRevision.count({ where }),
    ]);
    return {
      items: items.map((r) => ({
        ...r,
        document: documentSchema.parse(r.document),
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      page,
      limit: 12,
    };
  }
  async restore(
    shopId: number,
    id: string,
    expectedVersion: number,
    revisionVersion: number,
  ) {
    await this.design(shopId, id);
    const revision = await this.db.studioDesignRevision.findUnique({
      where: { designId_version: { designId: id, version: revisionVersion } },
    });
    if (!revision) throw new NotFoundException('Không tìm thấy phiên bản');
    return this.save(
      shopId,
      {
        name: revision.name,
        productId: revision.productId,
        sourceAssetId: revision.sourceAssetId,
        document: documentSchema.parse(revision.document),
        expectedVersion,
      },
      id,
      'RESTORE',
    );
  }
  async duplicate(shopId: number, id: string, expectedVersion: number) {
    const item = await this.design(shopId, id);
    if (item.version !== expectedVersion)
      throw new ConflictException('Phiên bản đã thay đổi');
    return this.save(
      shopId,
      {
        name: `${item.name.slice(0, 105)} — phương án`,
        productId: item.productId,
        sourceAssetId: item.sourceAssetId,
        document: documentSchema.parse(item.document),
      },
      undefined,
      'DUPLICATE',
    );
  }
  async applyProposal(
    shopId: number,
    id: string,
    expectedVersion: number,
    jobId: string,
  ) {
    const [design, job] = await Promise.all([
      this.design(shopId, id),
      this.db.studioJob.findFirst({
        where: {
          id: jobId,
          shopId,
          designId: id,
          status: 'SUCCEEDED',
          action: { in: ['LAYOUT', 'EDIT'] },
        },
      }),
    ]);
    if (
      !job ||
      job.designVersion !== expectedVersion ||
      design.version !== expectedVersion
    )
      throw new ConflictException(
        'Đề xuất thuộc phiên bản cũ hoặc không hợp lệ',
      );
    let document: StudioDocument;
    try {
      document = applyOperations(
        documentSchema.parse(design.document),
        proposalSchema.parse(
          (job.resultJson as { proposal?: unknown })?.proposal,
        ),
      );
    } catch {
      throw new BadRequestException('Đề xuất có thao tác không hợp lệ');
    }
    return this.save(
      shopId,
      {
        name: design.name,
        productId: design.productId,
        sourceAssetId: design.sourceAssetId,
        document,
        expectedVersion,
      },
      id,
      'AI_PROPOSAL',
    );
  }
  async deleteDesign(shopId: number, id: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      await this.design(shopId, id, tx);
      await tx.studioDesign.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
    return { deleted: true };
  }
  async brand(shopId: number, db: Db = this.db) {
    const item = await db.studioBrandKit.findUnique({ where: { shopId } });
    return item
      ? {
          logoAssetId: item.logoAssetId,
          colors: item.colors as string[],
          font: item.font,
        }
      : {
          logoAssetId: null,
          colors: ['#991b1b', '#fff7ed', '#1c1917'],
          font: 'Be Vietnam Pro',
        };
  }
  async saveBrand(
    shopId: number,
    input: { logoAssetId: string | null; colors: string[]; font: string },
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      if (
        input.logoAssetId &&
        (await this.ownedAsset(shopId, input.logoAssetId, tx)).kind !== 'LOGO'
      )
        throw new BadRequestException('Cần ảnh logo');
      await tx.studioBrandKit.upsert({
        where: { shopId },
        create: { shopId, ...input },
        update: input,
      });
      return input;
    });
  }
  async templates(shopId: number, page: number) {
    const where = { shopId, deletedAt: null };
    const [items, total] = await Promise.all([
      this.db.studioTemplate.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 12,
        skip: (page - 1) * 12,
      }),
      this.db.studioTemplate.count({ where }),
    ]);
    return {
      items: items.map((x) => ({
        id: x.id,
        name: x.name,
        document: documentSchema.parse(x.document),
        createdAt: x.createdAt.toISOString(),
      })),
      total,
      page,
      limit: 12,
    };
  }
  async createTemplate(
    shopId: number,
    designId: string,
    expectedVersion: number,
    name: string,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      const design = await this.design(shopId, designId, tx);
      if (design.version !== expectedVersion)
        throw new ConflictException('Phiên bản đã thay đổi');
      const document = documentSchema.parse(design.document);
      document.layers.product.assetId = null;
      document.layers.offer.text = '';
      document.offerConfirmed = false;
      await this.validate(shopId, document, undefined, undefined, tx);
      return tx.studioTemplate.create({
        data: {
          shopId,
          name,
          document,
          assets: {
            create: assetIds(document).map((assetId) => ({ assetId })),
          },
        },
      });
    });
  }
  async instantiate(
    shopId: number,
    id: string,
    name: string,
    productId: number | null,
  ) {
    const template = await this.db.studioTemplate.findFirst({
      where: { id, shopId, deletedAt: null },
    });
    if (!template) throw new NotFoundException('Không tìm thấy mẫu');
    const document = documentSchema.parse(template.document);
    document.layers.product.assetId = null;
    document.offerConfirmed = false;
    return this.save(
      shopId,
      { name, productId, sourceAssetId: null, document },
      undefined,
      'TEMPLATE',
    );
  }
  async deleteTemplate(shopId: number, id: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(92626003)::text`;
      const item = await tx.studioTemplate.findFirst({
        where: { id, shopId, deletedAt: null },
      });
      if (!item) throw new NotFoundException('Không tìm thấy mẫu');
      await tx.studioTemplate.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
    return { deleted: true };
  }
}
