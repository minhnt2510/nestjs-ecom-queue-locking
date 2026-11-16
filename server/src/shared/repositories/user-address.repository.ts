import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import type { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

/** Một địa chỉ trong sổ địa chỉ, lưu trong cột JSON `User.addresses`. */
export interface UserAddress {
  id: number;
  userId: number;
  fullName: string;
  phone: string;
  province: string;
  provinceCode: string | null;
  district: string;
  ward: string;
  detail: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AddressInput = Partial<
  Pick<
    UserAddress,
    | 'fullName'
    | 'phone'
    | 'province'
    | 'provinceCode'
    | 'district'
    | 'ward'
    | 'detail'
    | 'isDefault'
  >
>;

/** Mặc định trước, mới nhất trước (như thứ tự trước đây). */
const byDefaultThenNewest = (a: UserAddress, b: UserAddress) =>
  Number(b.isDefault) - Number(a.isDefault) ||
  b.createdAt.localeCompare(a.createdAt);

/**
 * Sổ địa chỉ của người dùng (tối đa 10 địa chỉ) nằm trong `User.addresses`.
 * Mỗi lần ghi khóa dòng User (FOR UPDATE) nên hai yêu cầu đồng thời không ghi đè nhau.
 */
@Injectable()
export class UserAddressRepository extends BaseRepository {
  private async load(
    db: Prisma.TransactionClient | PrismaService,
    userId: number,
    lock = false,
  ) {
    const rows = lock
      ? await db.$queryRaw<
          Array<{ addresses: unknown }>
        >`SELECT "addresses" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
      : await db.$queryRaw<
          Array<{ addresses: unknown }>
        >`SELECT "addresses" FROM "User" WHERE "id" = ${userId}`;
    const list = rows[0]?.addresses;
    return (Array.isArray(list) ? list : []).map((a) => ({
      ...(a as UserAddress),
      userId,
    }));
  }

  private async mutate<T>(
    userId: number,
    fn: (list: UserAddress[]) => { list: UserAddress[]; result: T },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { list, result } = fn(await this.load(tx, userId, true));
      // userId không lưu trong JSON (đã là khóa của dòng User).
      const stored = list.map((a) => {
        const { userId: owner, ...rest } = a;
        void owner;
        return rest;
      });
      await tx.user.update({
        where: { id: userId },
        data: { addresses: stored as Prisma.InputJsonValue },
      });
      return result;
    });
  }

  async countByUser(userId: number) {
    return (await this.load(this.prisma, userId)).length;
  }

  async findByUserId(userId: number) {
    return (await this.load(this.prisma, userId)).sort(byDefaultThenNewest);
  }

  async findById(id: number, userId: number) {
    return (
      (await this.load(this.prisma, userId)).find((a) => a.id === id) ?? null
    );
  }

  create(
    userId: number,
    data: Required<Omit<AddressInput, 'provinceCode' | 'isDefault'>> &
      AddressInput,
  ) {
    return this.mutate(userId, (list) => {
      const now = new Date().toISOString();
      const address: UserAddress = {
        id: list.reduce((max, a) => Math.max(max, a.id), 0) + 1,
        userId,
        fullName: data.fullName,
        phone: data.phone,
        province: data.province,
        provinceCode: data.provinceCode ?? null,
        district: data.district,
        ward: data.ward,
        detail: data.detail,
        isDefault: data.isDefault ?? false,
        createdAt: now,
        updatedAt: now,
      };
      const rest = address.isDefault
        ? list.map((a) => ({ ...a, isDefault: false }))
        : list;
      return { list: [...rest, address], result: address };
    });
  }

  update(id: number, userId: number, data: AddressInput) {
    return this.mutate(userId, (list) => {
      const now = new Date().toISOString();
      const clean = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v !== undefined),
      ) as AddressInput;
      const next = list.map((a) =>
        a.id === id
          ? { ...a, ...clean, updatedAt: now }
          : clean.isDefault
            ? { ...a, isDefault: false }
            : a,
      );
      return { list: next, result: next.find((a) => a.id === id)! };
    });
  }

  delete(id: number, userId: number) {
    return this.mutate(userId, (list) => ({
      list: list.filter((a) => a.id !== id),
      result: undefined,
    }));
  }
}
