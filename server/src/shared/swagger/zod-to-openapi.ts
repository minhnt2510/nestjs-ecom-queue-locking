import { z } from 'zod';

// Chuyển zod schema sang OpenAPI 3.0 JSON Schema để dùng với @nestjs/swagger.
// (zod-to-openapi không tương thích zod v4 trong registry hiện tại nên tự viết)

type ZodDef = any;

function unwrapInner(def: ZodDef): z.ZodType | undefined {
  return def.innerType ?? def.schema ?? def.in ?? undefined;
}

export function zodToOpenApi(schema: z.ZodType): Record<string, any> {
  const def: ZodDef = schema._def;
  const typeName = def.typeName;

  switch (typeName) {
    case 'ZodString': {
      const result: Record<string, any> = { type: 'string' };
      for (const check of def.checks ?? []) {
        switch (check.kind) {
          case 'min':
            result.minLength = check.value;
            break;
          case 'max':
            result.maxLength = check.value;
            break;
          case 'length':
            result.minLength = check.value;
            result.maxLength = check.value;
            break;
          case 'email':
            result.format = 'email';
            break;
          case 'url':
            result.format = 'uri';
            break;
          case 'regex':
            result.pattern = check.regex.source;
            break;
          case 'uuid':
            result.format = 'uuid';
            break;
          case 'datetime':
            result.format = 'date-time';
            break;
        }
      }
      return result;
    }
    case 'ZodNumber': {
      const result: Record<string, any> = { type: 'number' };
      for (const check of def.checks ?? []) {
        if (check.kind === 'min') result.minimum = check.value;
        if (check.kind === 'max') result.maximum = check.value;
        if (check.kind === 'int') result.type = 'integer';
      }
      return result;
    }
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodDate':
      return { type: 'string', format: 'date-time' };
    case 'ZodEnum':
      return { type: 'string', enum: [...def.values] };
    case 'ZodNativeEnum':
      return { type: 'string', enum: Object.values(def.values as object) };
    case 'ZodLiteral':
      return {
        type: typeof def.value === 'number' ? 'number' : 'string',
        enum: [def.value],
      };
    case 'ZodArray':
      return { type: 'array', items: zodToOpenApi(def.type) };
    case 'ZodObject': {
      const shape =
        typeof def.shape === 'function' ? def.shape() : def.shape;
      const properties: Record<string, any> = {};
      const required: string[] = [];
      for (const [key, valueSchema] of Object.entries(shape)) {
        properties[key] = zodToOpenApi(valueSchema as z.ZodType);
        if (!isOptional(valueSchema as z.ZodType)) required.push(key);
      }
      return { type: 'object', properties, required };
    }
    case 'ZodUnion':
      return { oneOf: def.options.map((o: z.ZodType) => zodToOpenApi(o)) };
    case 'ZodRecord':
      return {
        type: 'object',
        additionalProperties: zodToOpenApi(def.valueType),
      };
    case 'ZodNullable': {
      const inner = unwrapInner(def);
      return inner
        ? { ...zodToOpenApi(inner), nullable: true }
        : { nullable: true };
    }
    case 'ZodOptional':
    case 'ZodDefault':
    case 'ZodEffects':
    case 'ZodPipeline':
    case 'ZodTransform':
    case 'ZodBranded':
    case 'ZodCatch': {
      const inner = unwrapInner(def);
      return inner ? zodToOpenApi(inner) : {};
    }
    case 'ZodNull':
      return { nullable: true };
    default:
      return {};
  }
}

function isOptional(schema: z.ZodType): boolean {
  const typeName = (schema._def as ZodDef).typeName;
  return typeName === 'ZodOptional' || typeName === 'ZodDefault';
}
