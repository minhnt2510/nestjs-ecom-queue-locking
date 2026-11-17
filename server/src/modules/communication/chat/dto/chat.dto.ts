import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createConversationSchema = z
  .object({
    sellerId: z.number().int().positive(),
    productId: z.number().int().positive().optional(),
  })
  .strict();

const createMessageSchema = z
  .object({
    content: z.string().max(2000).optional(),
    imageUrl: z.string().max(500).optional(),
    voucherCode: z.string().max(20).optional(),
    productId: z.number().int().positive().optional(),
  })
  .strict();

const updateChatSettingsSchema = z
  .object({
    autoReplyEnabled: z.boolean().optional(),
    autoReplyMessage: z.string().max(500).optional(),
  })
  .strict();

const userSummarySchema = z.object({
  id: z.number(),
  name: z.string(),
  avatar: z.string().nullable(),
  shopName: z.string().nullable(),
});

const messageResponseSchema = z.object({
  id: z.number(),
  conversationId: z.number(),
  fromUserId: z.number(),
  toUserId: z.number(),
  content: z.string(),
  imageUrl: z.string().nullable(),
  voucherCode: z.string().nullable(),
  productId: z.number().nullable(),
  readAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  fromUser: userSummarySchema,
});

const productContextSchema = z.object({
  id: z.number(),
  sku: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});

const sellerChatSchema = userSummarySchema.extend({
  autoReplyEnabled: z.boolean().optional(),
  autoReplyMessage: z.string().nullable().optional(),
});

const conversationResponseSchema = z.object({
  id: z.number(),
  buyerId: z.number(),
  sellerId: z.number(),
  productId: z.number().nullable(),
  lastMessageAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  buyer: userSummarySchema,
  seller: sellerChatSchema,
  unreadCount: z.number(),
  lastMessage: messageResponseSchema.nullable().optional(),
  product: productContextSchema.nullable().optional(),
});

const conversationListResponseSchema = z.array(conversationResponseSchema);

const messageListResponseSchema = z.object({
  data: z.array(messageResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const chatSettingsResponseSchema = z.object({
  autoReplyEnabled: z.boolean(),
  autoReplyMessage: z.string().nullable(),
});

export class CreateConversationDto extends createZodDto(
  createConversationSchema,
) {}
export class CreateMessageDto extends createZodDto(createMessageSchema) {}
export class UpdateChatSettingsDto extends createZodDto(
  updateChatSettingsSchema,
) {}
export class MessageResponseDto extends createZodDto(messageResponseSchema) {}
export class MessageListResponseDto extends createZodDto(
  messageListResponseSchema,
) {}
export class ConversationResponseDto extends createZodDto(
  conversationResponseSchema,
) {}
export class ConversationListResponseDto extends createZodDto(
  conversationListResponseSchema,
) {}
export class ChatSettingsResponseDto extends createZodDto(
  chatSettingsResponseSchema,
) {}
