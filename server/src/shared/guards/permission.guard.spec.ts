import { jest } from '@jest/globals';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { REQUIRE_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';
import { MessageService } from '../messages/index.js';
import { PermissionCacheService } from '../services/permission-cache.service.js';
import { PermissionGuard } from './permission.guard.js';

describe('PermissionGuard (RBAC)', () => {
  let guard: PermissionGuard;
  let reflector: Reflector;
  let permissionCache: PermissionCacheService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermissionGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
        {
          provide: PermissionCacheService,
          useValue: {
            getByRoleId: jest.fn(),
          },
        },
        {
          provide: MessageService,
          useValue: {
            t: jest.fn().mockReturnValue('Permission denied'),
          },
        },
      ],
    }).compile();

    guard = module.get<PermissionGuard>(PermissionGuard);
    reflector = module.get<Reflector>(Reflector);
    permissionCache = module.get<PermissionCacheService>(PermissionCacheService);
  });

  it('should allow access if no permissions required', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(null);
    const ctx = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as unknown as ExecutionContext;
    
    expect(await guard.canActivate(ctx)).toBe(true);
  });

  it('should deny access if user lacks required permission (tài khoản chưa đăng ký Seller gọi API Seller)', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['order:manage']);
    // user only has 'order:read'
    jest.spyOn(permissionCache, 'getByRoleId').mockResolvedValue(new Set(['order:read']));
    
    const ctx = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user: { roleId: 3 } }) }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('should allow access if user has required permission', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['order:manage']);
    jest.spyOn(permissionCache, 'getByRoleId').mockResolvedValue(new Set(['order:manage', 'order:read']));
    
    const ctx = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user: { roleId: 2 } }) }),
    } as unknown as ExecutionContext;

    expect(await guard.canActivate(ctx)).toBe(true);
  });
});
