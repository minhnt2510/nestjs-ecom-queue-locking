import { Module } from '@nestjs/common';
import { PermissionController } from './permission.controller.js';
import { PermissionService } from './permission.service.js';
import { RoleController } from './role.controller.js';
import { RoleService } from './role.service.js';

/** Phân quyền: vai trò và quyền theo path/method. */
@Module({
  controllers: [RoleController, PermissionController],
  providers: [RoleService, PermissionService],
})
export class AccessControlModule {}
