import { createSchema } from 'zod-openapi';
import type { z } from 'zod';

export function zodToOpenApi(schema: z.ZodType): Record<string, any> {
  return createSchema(schema).schema as Record<string, any>;
}
