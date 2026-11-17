import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PermissionRepository } from '../../domain/repositories/permission.repository.js';

@Injectable()
export class PermissionCacheService {
  private readonly cache = new Map<number, Set<string>>();
  private generation = 0;

  constructor(private readonly permissionRepository: PermissionRepository) {}

  async getByRoleId(roleId: number): Promise<Set<string>> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const cached = this.cache.get(roleId);
      if (cached) {
        return cached;
      }

      const generation = this.generation;
      const names = await this.permissionRepository.findNamesByRoleId(roleId);
      // A pending read must not repopulate permissions revoked while it ran.
      if (generation !== this.generation) continue;
      const permissions = new Set(names);
      this.cache.set(roleId, permissions);
      return permissions;
    }
    // Fail closed during repeated concurrent edits, never use stale privileges.
    throw new ServiceUnavailableException('Permissions are being updated');
  }

  invalidateRole(roleId: number) {
    this.generation++;
    this.cache.delete(roleId);
  }

  invalidateAll() {
    this.generation++;
    this.cache.clear();
  }
}
