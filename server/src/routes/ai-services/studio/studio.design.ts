import { z } from 'zod';

export const formatSchema = z.enum(['square', 'landscape', 'portrait']);
export const fontSchema = z.enum(['Be Vietnam Pro', 'Cormorant Garamond']);
export const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const box = {
  x: z.number().finite().min(-1).max(2),
  y: z.number().finite().min(-1).max(2),
  width: z.number().finite().min(0.01).max(2),
  height: z.number().finite().min(0.01).max(2),
  rotation: z.number().finite().min(-180).max(180),
  visible: z.boolean(),
};
const image = z
  .object({ ...box, assetId: z.string().uuid().nullable() })
  .strict();
const text = z
  .object({
    ...box,
    text: z.string().max(500),
    color: colorSchema,
    font: fontSchema,
    fontSize: z.number().finite().min(8).max(160),
    align: z.enum(['left', 'center', 'right']),
    bold: z.boolean(),
  })
  .strict();
export const documentSchema = z
  .object({
    schemaVersion: z.literal(1),
    format: formatSchema,
    background: z
      .object({ color: colorSchema, assetId: z.string().uuid().nullable() })
      .strict(),
    layers: z
      .object({
        product: image,
        logo: image,
        title: text,
        description: text,
        offer: text,
      })
      .strict(),
    offerConfirmed: z.boolean(),
    backgroundPrompt: z.string().max(2000),
  })
  .strict();
export type StudioDocument = z.infer<typeof documentSchema>;
export const designInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    productId: z.number().int().positive().nullable(),
    sourceAssetId: z.string().uuid().nullable(),
    document: documentSchema,
  })
  .strict();
export const designPatch = designInput.extend({
  expectedVersion: z.number().int().positive(),
});
export const versionInput = z
  .object({ expectedVersion: z.number().int().positive() })
  .strict();
export const restoreInput = versionInput.extend({
  revisionVersion: z.number().int().positive(),
});
export const proposalInput = versionInput.extend({ jobId: z.string().uuid() });
export const brandInput = z
  .object({
    logoAssetId: z.string().uuid().nullable(),
    colors: z.tuple([colorSchema, colorSchema, colorSchema]),
    font: fontSchema,
  })
  .strict();
export const templateInput = z
  .object({
    designId: z.string().uuid(),
    expectedVersion: z.number().int().positive(),
    name: z.string().trim().min(1).max(120),
  })
  .strict();
export const instantiateInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    productId: z.number().int().positive().nullable(),
  })
  .strict();
export const presetSchema = z.enum([
  'PRODUCT_LEFT',
  'PRODUCT_RIGHT',
  'PRODUCT_CENTER',
]);
export const operationSchema = z
  .object({
    layer: z.enum([
      'background',
      'product',
      'logo',
      'title',
      'description',
      'offer',
    ]),
    field: z.enum([
      'x',
      'y',
      'width',
      'height',
      'rotation',
      'visible',
      'text',
      'color',
      'font',
      'fontSize',
      'align',
      'bold',
    ]),
    value: z.union([z.string().max(500), z.number().finite(), z.boolean()]),
  })
  .strict();
export const proposalSchema = z
  .object({
    summaryVi: z.string().max(2000),
    layoutPreset: presetSchema.nullable(),
    operations: z.array(operationSchema).max(20),
    backgroundPrompt: z.string().max(2000),
    warningsVi: z.array(z.string().max(500)).max(10),
  })
  .strict();
export const analysisSchema = z
  .object({
    summaryVi: z.string().min(1).max(3000),
    findings: z
      .array(
        z
          .object({
            category: z.enum([
              'LIGHT',
              'SHARPNESS',
              'BACKGROUND',
              'ANGLE',
              'PRODUCT',
              'LIMITATION',
            ]),
            observation: z.string().max(500),
            recommendation: z.string().max(500),
          })
          .strict(),
      )
      .max(12),
  })
  .strict();
export const reviewSchema = z
  .object({
    summaryVi: z.string().min(1).max(3000),
    findings: z
      .array(
        z
          .object({
            layer: z.enum([
              'background',
              'product',
              'logo',
              'title',
              'description',
              'offer',
              'design',
            ]),
            severity: z.enum(['INFO', 'WARNING']),
            message: z.string().max(600),
          })
          .strict(),
      )
      .max(15),
  })
  .strict();
export function assetIds(doc: StudioDocument, source?: string | null) {
  return [
    ...new Set(
      [
        source,
        doc.background.assetId,
        doc.layers.product.assetId,
        doc.layers.logo.assetId,
      ].filter((x): x is string => !!x),
    ),
  ];
}
export function applyPreset(
  doc: StudioDocument,
  preset: z.infer<typeof presetSchema>,
) {
  const next = structuredClone(doc);
  const productLeft = preset === 'PRODUCT_LEFT',
    center = preset === 'PRODUCT_CENTER';
  Object.assign(next.layers.product, {
    x: center ? 0.25 : productLeft ? 0.05 : 0.55,
    y: 0.15,
    width: 0.4,
  });
  for (const [name, y] of [
    ['title', center ? 0.65 : 0.25],
    ['description', center ? 0.77 : 0.43],
    ['offer', center ? 0.88 : 0.65],
  ] as const)
    Object.assign(next.layers[name], {
      x: center ? 0.1 : productLeft ? 0.53 : 0.05,
      y,
      width: center ? 0.8 : 0.42,
      align: center ? 'center' : 'left',
    });
  return next;
}
export function applyOperations(
  doc: StudioDocument,
  result: z.infer<typeof proposalSchema>,
) {
  let next = result.layoutPreset
    ? applyPreset(doc, result.layoutPreset)
    : structuredClone(doc);
  for (const op of result.operations) {
    const target =
      op.layer === 'background' ? next.background : next.layers[op.layer];
    const allowed =
      op.layer === 'background'
        ? ['color']
        : op.layer === 'product' || op.layer === 'logo'
          ? ['x', 'y', 'width', 'height', 'rotation', 'visible']
          : [
              'x',
              'y',
              'width',
              'height',
              'rotation',
              'visible',
              'text',
              'color',
              'font',
              'fontSize',
              'align',
              'bold',
            ];
    if (!allowed.includes(op.field))
      throw new Error('Unsupported layer operation');
    (target as Record<string, unknown>)[op.field] = op.value;
  }
  if (
    ['title', 'description', 'offer'].some(
      (key) =>
        next.layers[key as 'title' | 'description' | 'offer'].text !==
        doc.layers[key as 'title' | 'description' | 'offer'].text,
    )
  )
    next.offerConfirmed = false;
  if (result.backgroundPrompt) next.backgroundPrompt = result.backgroundPrompt;
  next = documentSchema.parse(next);
  return next;
}
