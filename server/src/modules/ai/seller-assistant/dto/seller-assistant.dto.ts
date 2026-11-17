import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const assistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1000),
});

/** Lịch sử hội thoại chỉ giữ ở trình duyệt; mỗi lần hỏi gửi kèm vài tin gần nhất để AI hiểu ngữ cảnh. */
const assistantChatSchema = z
  .object({
    messages: z.array(assistantMessageSchema).min(1).max(12),
  })
  .strict();

const assistantLinkSchema = z.object({ label: z.string(), to: z.string() });

const assistantChatResponseSchema = z.object({
  reply: z.string(),
  tool: z.string(),
  days: z.number(),
  links: z.array(assistantLinkSchema),
  usedAi: z.boolean(),
  model: z.string(),
});

const assistantSamplesResponseSchema = z.object({
  questions: z.array(z.string()),
});

const suggestionSchema = z.object({
  key: z.string(),
  level: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  title: z.string(),
  detail: z.string(),
  link: z.string(),
});

const assistantDigestResponseSchema = z.object({
  suggestions: z.array(suggestionSchema),
  summary: z.string(),
  model: z.string(),
  generatedAt: z.string(),
});

export class AssistantChatDto extends createZodDto(assistantChatSchema) {}
export class AssistantChatResponseDto extends createZodDto(
  assistantChatResponseSchema,
) {}
export class AssistantSamplesResponseDto extends createZodDto(
  assistantSamplesResponseSchema,
) {}
export class AssistantDigestResponseDto extends createZodDto(
  assistantDigestResponseSchema,
) {}
