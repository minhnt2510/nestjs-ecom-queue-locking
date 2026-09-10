/**
 * Script: Fix openapi.json for Orval compatibility.
 * Converts OpenAPI 3.1 nullable syntax (anyOf [..., { type: 'null' }])
 * back to OpenAPI 3.0 style (nullable: true) that Orval can parse.
 * Also fixes exclusiveMinimum from number to boolean.
 *
 * Usage: node scripts/fix-openapi.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const filePath = join(__dirname, '..', 'openapi.json');

function fixNullable(obj) {
  if (Array.isArray(obj)) {
    return obj.map(fixNullable);
  }
  if (obj !== null && typeof obj === 'object') {
    // Fix anyOf: [...schema, { type: 'null' }] => { ...schema, nullable: true }
    if (Array.isArray(obj.anyOf)) {
      const nullIdx = obj.anyOf.findIndex(
        (s) => s && typeof s === 'object' && s.type === 'null' && Object.keys(s).length === 1
      );
      if (nullIdx !== -1) {
        const schemas = obj.anyOf.filter((_, i) => i !== nullIdx);
        const rest = { ...obj };
        delete rest.anyOf;
        if (schemas.length === 1) {
          // Merge single remaining schema with nullable
          return fixNullable({ ...schemas[0], ...rest, nullable: true });
        } else {
          return fixNullable({ ...rest, anyOf: schemas, nullable: true });
        }
      }
    }

    // Fix exclusiveMinimum from number to boolean (OAS 3.0 style)
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key === 'exclusiveMinimum' && typeof value === 'number') {
        // In OAS 3.0, exclusiveMinimum is boolean; minimum holds the value
        result['minimum'] = value;
        result['exclusiveMinimum'] = true;
      } else {
        result[key] = fixNullable(value);
      }
    }
    return result;
  }
  return obj;
}

const raw = JSON.parse(readFileSync(filePath, 'utf-8'));
const fixed = fixNullable(raw);
writeFileSync(filePath, JSON.stringify(fixed, null, 2), 'utf-8');
console.log('✅ openapi.json fixed for Orval compatibility');
