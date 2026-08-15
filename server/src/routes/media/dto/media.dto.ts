import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const getPresignedUrlSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.string().min(1),
});

export class GetPresignedUrlDto extends createZodDto(getPresignedUrlSchema) {}
