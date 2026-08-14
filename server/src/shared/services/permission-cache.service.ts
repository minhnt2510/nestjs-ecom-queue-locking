import { Injectable } from '@nestjs/common';
import { PermissionRepository } from '../repositories/permission.repository.js';

@Injectable()
export class PermissionCacheService {
  private readonly cache = new Map<number, Set<string>>();

  constructor(private readonly permissionRepository: PermissionRepository) {}

  async getByRoleId(roleId: number): Promise<Set<string>> {
    const cached = this.cache.get(roleId);
    if (cached) {
      return cached;
    }

    const names = await this.permissionRepository.findNamesByRoleId(roleId);
    const set = new Set(names);
    this.cache.set(roleId, set);
    return set;
  }

  invalidateRole(roleId: number) {
    this.cache.delete(roleId);
  }

  invalidateAll() {
    this.cache.clear();
  }
}
