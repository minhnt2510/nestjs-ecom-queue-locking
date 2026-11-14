import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { ChatService } from './chat.service.js';
import {
  ChatSettingsResponseDto,
  ConversationListResponseDto,
  ConversationResponseDto,
  CreateConversationDto,
  CreateMessageDto,
  MessageListResponseDto,
  MessageResponseDto,
  UpdateChatSettingsDto,
} from './dto/chat.dto.js';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  @ApiZodOkResponse(ConversationListResponseDto)
  @ZodSerializerDto(ConversationListResponseDto)
  findAll(@CurrentUser() user: AuthUser) {
    return this.chatService.findAll(user);
  }

  @Post('conversations')
  @ApiZodBody(CreateConversationDto)
  @ApiZodOkResponse(ConversationResponseDto)
  @ZodSerializerDto(ConversationResponseDto)
  create(@Body() dto: CreateConversationDto, @CurrentUser() user: AuthUser) {
    return this.chatService.create(dto, user);
  }

  @Get('conversations/:id')
  @ApiZodOkResponse(ConversationResponseDto)
  @ZodSerializerDto(ConversationResponseDto)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chatService.getConversation(id, user);
  }

  @Get('conversations/:id/messages')
  @ApiZodOkResponse(MessageListResponseDto)
  @ZodSerializerDto(MessageListResponseDto)
  messages(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.chatService.messages(
      id,
      Number(page ?? 1),
      Number(limit ?? 30),
      user,
    );
  }

  @Post('conversations/:id/messages')
  @ApiZodBody(CreateMessageDto)
  @ApiZodOkResponse(MessageResponseDto)
  @ZodSerializerDto(MessageResponseDto)
  send(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chatService.sendMessage(id, dto, user);
  }

  @Patch('conversations/:id/read')
  markRead(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chatService.markRead(id, user);
  }

  @Patch('settings')
  @ApiZodBody(UpdateChatSettingsDto)
  @ApiZodOkResponse(ChatSettingsResponseDto)
  @ZodSerializerDto(ChatSettingsResponseDto)
  updateSettings(
    @Body() dto: UpdateChatSettingsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chatService.updateSettings(dto, user);
  }
}
