import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SellerApplicationStatus } from '../../../../generated/prisma/client.js';
import { MailService } from '../../../shared/services/mail.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';

const SELECT = {
  id: true,
  email: true,
  name: true,
  phoneNumber: true,
  shopName: true,
  address: true,
  citizenId: true,
  sellerApplicationStatus: true,
  sellerApplicationNote: true,
  sellerAppliedAt: true,
  sellerReviewedAt: true,
} as const;

const maskCitizenId = (v: string | null) =>
  v ? `${'•'.repeat(Math.max(0, v.length - 4))}${v.slice(-4)}` : null;

/**
 * UC28: sàn xem và duyệt hồ sơ đăng ký mở shop.
 * Đăng ký → tài khoản BLOCKED + hồ sơ PENDING. Duyệt → ACTIVE + APPROVED. Từ chối → giữ BLOCKED + REJECTED kèm lý do.
 * Mỗi bước dùng cập nhật có điều kiện (chỉ khi hồ sơ còn PENDING) nên hai admin bấm cùng lúc chỉ một lần có hiệu lực.
 */
@Injectable()
export class SellerApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async list(status: SellerApplicationStatus) {
    const [rows, grouped] = await Promise.all([
      this.prisma.user.findMany({
        where: { sellerApplicationStatus: status, deletedAt: null },
        select: SELECT,
        orderBy: { sellerAppliedAt: status === 'PENDING' ? 'asc' : 'desc' },
        take: 200,
      }),
      this.prisma.user.groupBy({
        by: ['sellerApplicationStatus'],
        where: { sellerApplicationStatus: { not: null }, deletedAt: null },
        _count: { _all: true },
      }),
    ]);
    const phones = [...new Set(rows.map((r) => r.phoneNumber))];
    const phoneUse = phones.length
      ? await this.prisma.user.groupBy({
          by: ['phoneNumber'],
          where: { phoneNumber: { in: phones }, deletedAt: null },
          _count: { _all: true },
        })
      : [];
    const dupPhones = new Set(
      phoneUse.filter((p) => p._count._all > 1).map((p) => p.phoneNumber),
    );
    const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const g of grouped)
      if (g.sellerApplicationStatus)
        counts[g.sellerApplicationStatus] = g._count._all;
    return {
      data: rows.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        phoneNumber: r.phoneNumber,
        shopName: r.shopName,
        address: r.address,
        citizenIdMasked: maskCitizenId(r.citizenId),
        status: r.sellerApplicationStatus!,
        note: r.sellerApplicationNote,
        appliedAt: r.sellerAppliedAt,
        reviewedAt: r.sellerReviewedAt,
        duplicatePhone: dupPhones.has(r.phoneNumber),
      })),
      counts,
    };
  }

  async approve(id: number, adminId: number, note?: string) {
    const user = await this.mustGetPending(id);
    const updated = await this.prisma.user.updateMany({
      where: { id, sellerApplicationStatus: 'PENDING' },
      data: {
        status: 'ACTIVE',
        sellerApplicationStatus: 'APPROVED',
        sellerApplicationNote: note?.trim() || null,
        sellerReviewedAt: new Date(),
        sellerReviewedById: adminId,
        updatedById: adminId,
      },
    });
    if (updated.count !== 1)
      throw new BadRequestException('Hồ sơ vừa được xử lý bởi người khác.');
    void this.mail
      .sendNoticeEmail(user.email, {
        subject: 'Hồ sơ mở shop đã được duyệt',
        heading: `Chúc mừng ${user.shopName ?? user.name}!`,
        lines: [
          'Sàn đã duyệt hồ sơ mở shop của bạn. Bạn có thể đăng nhập và bắt đầu đăng sản phẩm.',
          ...(note?.trim() ? [`Ghi chú từ sàn: ${note.trim()}`] : []),
        ],
        cta: { label: 'Đăng nhập kênh người bán', path: '/login' },
      })
      .catch(() => undefined);
    return { success: true };
  }

  async reject(id: number, adminId: number, reason: string) {
    const user = await this.mustGetPending(id);
    const updated = await this.prisma.user.updateMany({
      where: { id, sellerApplicationStatus: 'PENDING' },
      data: {
        status: 'BLOCKED',
        sellerApplicationStatus: 'REJECTED',
        sellerApplicationNote: reason.trim(),
        sellerReviewedAt: new Date(),
        sellerReviewedById: adminId,
        updatedById: adminId,
      },
    });
    if (updated.count !== 1)
      throw new BadRequestException('Hồ sơ vừa được xử lý bởi người khác.');
    void this.mail
      .sendNoticeEmail(user.email, {
        subject: 'Hồ sơ mở shop chưa được duyệt',
        heading: `Hồ sơ "${user.shopName ?? user.name}" chưa được duyệt`,
        lines: [
          `Lý do: ${reason.trim()}`,
          'Vui lòng liên hệ sàn để bổ sung thông tin.',
        ],
      })
      .catch(() => undefined);
    return { success: true };
  }

  private async mustGetPending(id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        email: true,
        name: true,
        shopName: true,
        sellerApplicationStatus: true,
      },
    });
    if (!user || !user.sellerApplicationStatus)
      throw new NotFoundException('Không tìm thấy hồ sơ mở shop.');
    if (user.sellerApplicationStatus !== 'PENDING')
      throw new BadRequestException('Hồ sơ này đã được xử lý.');
    return user;
  }
}
