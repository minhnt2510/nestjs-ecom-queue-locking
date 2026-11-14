import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import {
  documentSchema,
  designInput,
  designPatch,
  versionInput,
  restoreInput,
  proposalInput,
  brandInput,
  templateInput,
  instantiateInput,
} from './studio.design.js';
export const actionSchema = z.enum([
  'IMAGE_EDIT',
  'GENERATE_BACKGROUND',
  'ANALYZE',
  'LAYOUT',
  'EDIT',
  'REVIEW',
]);
export const jobInputSchema = z
  .object({
    type: z.enum(['IMAGE', 'BANNER']).default('BANNER'),
    style: z.enum(['WHITE', 'MINIMAL', 'PROMO']).default('MINIMAL'),
    action: actionSchema.default('GENERATE_BACKGROUND'),
    designId: z.string().uuid().optional(),
    designVersion: z.number().int().positive().optional(),
    prompt: z.string().trim().min(5).max(2000),
    requestKey: z.string().uuid(),
    sourceAssetId: z.string().uuid().optional(),
    productId: z.number().int().positive().optional(),
  })
  .strict();
export type JobInput = z.infer<typeof jobInputSchema>;
export class StudioJobDto extends createZodDto(jobInputSchema) {}
const asset = z.object({
  id: z.string(),
  kind: z.string(),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  mime: z.string(),
  designId: z.string().nullable(),
  designVersion: z.number().nullable(),
  createdAt: z.string(),
});
const job = z.object({
  id: z.string(),
  type: z.string(),
  style: z.string(),
  prompt: z.string(),
  sourceAssetId: z.string().nullable(),
  resultAssetId: z.string().nullable(),
  status: z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'UNKNOWN']),
  errorCode: z.string().nullable(),
  model: z.string(),
  productId: z.number().nullable(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
  action: actionSchema,
  designId: z.string().nullable(),
  designVersion: z.number().nullable(),
  resultJson: z.unknown().nullable(),
  usageJson: z.unknown().nullable(),
  actualCostVnd: z.number().nullable(),
  providerRequestId: z.string().nullable(),
});
export class StudioAssetResponse extends createZodDto(asset) {}
export class StudioJobResponse extends createZodDto(job) {}
export class StudioJobsResponse extends createZodDto(
  z.object({
    items: z.array(job),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
export class StudioAssetsResponse extends createZodDto(
  z.object({
    items: z.array(asset),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
export class StudioCapabilitiesResponse extends createZodDto(
  z.object({
    configured: z.boolean(),
    generation: z.boolean(),
    editing: z.boolean(),
    editingReason: z.string(),
    editingModel: z.string(),
    editingEstimatedVnd: z.number().nullable(),
    model: z.string(),
    estimatedRequestVnd: z.number(),
    budgetVnd: z.number(),
    remainingEstimatedVnd: z.number(),
    shopId: z.number(),
    note: z.string(),
    text: z.object({
      available: z.boolean(),
      model: z.string(),
      estimatedVnd: z.number().nullable(),
    }),
    vision: z.object({
      available: z.boolean(),
      verified: z.boolean(),
      model: z.string(),
      estimatedVnd: z.number().nullable(),
    }),
  }),
) {}

export class StudioDesignCreateDto extends createZodDto(designInput) {}
export class StudioDesignPatchDto extends createZodDto(designPatch) {}
export class StudioVersionDto extends createZodDto(versionInput) {}
export class StudioRestoreDto extends createZodDto(restoreInput) {}
export class StudioApplyDto extends createZodDto(proposalInput) {}
export class StudioBrandDto extends createZodDto(brandInput) {}
export class StudioTemplateCreateDto extends createZodDto(templateInput) {}
export class StudioInstantiateDto extends createZodDto(instantiateInput) {}
const design = designInput.extend({
  id: z.string(),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export class StudioDesignResponse extends createZodDto(design) {}
export class StudioDesignsResponse extends createZodDto(
  z.object({
    items: z.array(design),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
export class StudioRevisionsResponse extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        designId: z.string(),
        version: z.number(),
        name: z.string(),
        productId: z.number().nullable(),
        sourceAssetId: z.string().nullable(),
        document: documentSchema,
        source: z.string(),
        createdAt: z.string(),
      }),
    ),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
const template = z.object({
  id: z.string(),
  name: z.string(),
  document: documentSchema,
  createdAt: z.string(),
});
export class StudioTemplateResponse extends createZodDto(template) {}
export class StudioTemplatesResponse extends createZodDto(
  z.object({
    items: z.array(template),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
export class StudioProductsResponse extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        sku: z.string(),
        basePrice: z.number(),
      }),
    ),
    total: z.number(),
    page: z.number(),
    limit: z.number(),
  }),
) {}
export class StudioDeletedResponse extends createZodDto(
  z.object({ deleted: z.boolean() }),
) {}
