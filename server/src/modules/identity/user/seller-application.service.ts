import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SellerApplicationStatus } from '../../../../generated/prisma/client.js';
import { MailService } from '../../../core/mail/mail.service.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';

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
      this.prisma.shop.findMany({
        where: { applicationStatus: status },
        include: {
          seller: {
            select: { id: true, email: true, name: true, phone: true },
          },
        },
        orderBy: { createdAt: status === 'PENDING' ? 'asc' : 'desc' },
        take: 200,
      }),
      this.prisma.shop.groupBy({
        by: ['applicationStatus'],
        _count: { _all: true },
      }),
    ]);
    const phones = [...new Set(rows.map((r) => r.seller.phone))];
    const phoneUse = phones.length
      ? await this.prisma.user.groupBy({
          by: ['phone'],
          where: { phone: { in: phones } },
          _count: { _all: true },
        })
      : [];
    const dupPhones = new Set(
      phoneUse.filter((p) => p._count._all > 1).map((p) => p.phone),
    );
    const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const g of grouped) counts[g.applicationStatus] = g._count._all;
    return {
      data: rows.map((r) => ({
        id: r.seller.id,
        email: r.seller.email,
        name: r.seller.name,
        phone: r.seller.phone,
        shopName: r.name,
        address: r.pickupAddress,
        citizenIdMasked: maskCitizenId(r.citizenId),
        status: r.applicationStatus,
        note: r.applicationNote,
        appliedAt: r.createdAt,
        reviewedAt: r.applicationStatus === 'PENDING' ? null : r.updatedAt,
        duplicatePhone: dupPhones.has(r.seller.phone),
      })),
      counts,
    };
  }

  /** Đổi trạng thái hồ sơ chỉ khi còn PENDING, cùng lúc mở/khóa tài khoản. */
  private async decide(
    id: number,
    applicationStatus: 'APPROVED' | 'REJECTED',
    note: string | null,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.shop.updateMany({
        where: { sellerId: id, applicationStatus: 'PENDING' },
        data: { applicationStatus, applicationNote: note },
      });
      if (updated.count !== 1)
        throw new BadRequestException('Hồ sơ vừa được xử lý bởi người khác.');
      await tx.user.update({
        where: { id },
        data: {
          status: applicationStatus === 'APPROVED' ? 'ACTIVE' : 'BLOCKED',
        },
      });
    });
  }

  async approve(id: number, _adminId: number, note?: string) {
    const user = await this.mustGetPending(id);
    await this.decide(id, 'APPROVED', note?.trim() || null);
    void this.mail
      .sendNoticeEmail(user.email, {
        subject: 'Hồ sơ mở shop đã được duyệt',
        heading: `Chúc mừng ${user.shopName}!`,
        lines: [
          'Sàn đã duyệt hồ sơ mở shop của bạn. Bạn có thể đăng nhập và bắt đầu đăng sản phẩm.',
          ...(note?.trim() ? [`Ghi chú từ sàn: ${note.trim()}`] : []),
        ],
        cta: { label: 'Đăng nhập kênh người bán', path: '/login' },
      })
      .catch(() => undefined);
    return { success: true };
  }

  async reject(id: number, _adminId: number, reason: string) {
    const user = await this.mustGetPending(id);
    await this.decide(id, 'REJECTED', reason.trim());
    void this.mail
      .sendNoticeEmail(user.email, {
        subject: 'Hồ sơ mở shop chưa được duyệt',
        heading: `Hồ sơ "${user.shopName}" chưa được duyệt`,
        lines: [
          `Lý do: ${reason.trim()}`,
          'Vui lòng liên hệ sàn để bổ sung thông tin.',
        ],
      })
      .catch(() => undefined);
    return { success: true };
  }

  private async mustGetPending(id: number) {
    const shop = await this.prisma.shop.findUnique({
      where: { sellerId: id },
      select: {
        name: true,
        applicationStatus: true,
        seller: { select: { email: true } },
      },
    });
    if (!shop) throw new NotFoundException('Không tìm thấy hồ sơ mở shop.');
    if (shop.applicationStatus !== 'PENDING')
      throw new BadRequestException('Hồ sơ này đã được xử lý.');
    return { email: shop.seller.email, shopName: shop.name };
  }
}
