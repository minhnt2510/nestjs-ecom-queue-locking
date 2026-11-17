import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ShoppingAssistantResponseSchema } from '../../core/dto/ai.dto.js';

/** Lịch sử chỉ giữ ở trình duyệt; mỗi lần hỏi gửi kèm vài tin gần nhất. Ảnh dùng cho tìm sản phẩm như trợ lý cũ. */
const buyerAssistantChatSchema = z
  .object({
    message: z.string().max(1000).default(''),
    imageBase64: z.string().optional(),
    imageName: z.string().max(200).optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(2000),
        }),
      )
      .max(12)
      .optional(),
    style: z.enum(['helpful', 'humorous', 'concise']).default('helpful'),
  })
  .strict();

const buyerAssistantChatResponseSchema = ShoppingAssistantResponseSchema.extend(
  {
    tool: z.string(),
    links: z.array(z.object({ label: z.string(), to: z.string() })),
  },
);

export class BuyerAssistantChatDto extends createZodDto(
  buyerAssistantChatSchema,
) {}
export class BuyerAssistantChatResponseDto extends createZodDto(
  buyerAssistantChatResponseSchema,
) {}
