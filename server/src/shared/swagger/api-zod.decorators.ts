import { Type } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';
import { zodToOpenApi } from './zod-to-openapi.js';

type ZodDtoClass = Type & { schema: z.ZodType };

export function ApiZodBody(dto: ZodDtoClass) {
  return ApiBody({ schema: zodToOpenApi(dto.schema) as object });
}

export function ApiZodOkResponse(dto: ZodDtoClass | z.ZodType) {
  const schema = 'schema' in dto ? dto.schema : dto;
  return ApiOkResponse({ schema: zodToOpenApi(schema) as object });
}

export function ApiZodResponse(status: number, dto: ZodDtoClass) {
  return ApiResponse({ status, schema: zodToOpenApi(dto.schema) as object });
}
