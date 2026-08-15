import 'dotenv/config';
import { writeFileSync } from 'node:fs';

// zod-openapi sinh JSON Schema 3.1 (type: "null"); orval validate theo OpenAPI 3.0
// nên chuyển anyOf:[{type:X},{type:"null"}] -> {type:X, nullable:true}
function toOpenApi30(schema) {
  if (schema === null || typeof schema !== 'object') return schema;
  if (Array.isArray(schema.anyOf) && schema.anyOf.length === 2) {
    const nullIdx = schema.anyOf.findIndex(
      (s) => s && s.type === 'null',
    );
    const other = schema.anyOf[nullIdx === 0 ? 1 : 0];
    if (nullIdx >= 0 && other) {
      return { ...toOpenApi30(other), nullable: true };
    }
  }
  const out = Array.isArray(schema) ? [] : {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'anyOf') {
      out.anyOf = v.map(toOpenApi30);
    } else if (k === 'exclusiveMinimum' && typeof v === 'number') {
      out.minimum = v;
    } else if (k === 'exclusiveMaximum' && typeof v === 'number') {
      out.maximum = v;
    } else if (v && typeof v === 'object') {
      out[k] = toOpenApi30(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

const port = process.env.PORT ?? 3000;
const res = await fetch(`http://localhost:${port}/swagger-json`);
if (!res.ok) {
  throw new Error(`Swagger endpoint unreachable (HTTP ${res.status}). Is the server running?`);
}
const doc = toOpenApi30(await res.json());
writeFileSync('openapi.json', JSON.stringify(doc, null, 2));
console.log(`Exported openapi.json (${Object.keys(doc.paths ?? {}).length} paths)`);
