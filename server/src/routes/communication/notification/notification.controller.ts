import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodOkResponse,
  ApiZodBody,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  NotificationListResponseDto,
  NotificationQueryDto,
  UnreadCountResponseDto,
  BroadcastNotificationDto,
} from './dto/notification.dto.js';
import { NotificationService } from './notification.service.js';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.notification.read)
  @ApiZodOkResponse(NotificationListResponseDto)
  findAll(@Query() query: NotificationQueryDto, @CurrentUser() user: AuthUser) {
    return this.notificationService.findAll(
      user.sub,
      query.page,
      query.limit,
      query.type,
    );
  }

  @Get('unread-count')
  @RequirePermissions(PERMISSIONS.notification.read)
  @ApiZodOkResponse(UnreadCountResponseDto)
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.notificationService.unreadCount(user.sub);
  }

  @Patch(':id/read')
  @RequirePermissions(PERMISSIONS.notification.read)
  markRead(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.notificationService.markRead(id, user.sub);
  }

  @Patch('read-all')
  @RequirePermissions(PERMISSIONS.notification.read)
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.notificationService.markAllRead(user.sub);
  }

  @Post('broadcast')
  @RequirePermissions(PERMISSIONS.notification.manage)
  @ApiZodBody(BroadcastNotificationDto)
  broadcast(@Body() dto: BroadcastNotificationDto) {
    return this.notificationService.broadcast(dto.role, dto.title, dto.message);
  }
}
