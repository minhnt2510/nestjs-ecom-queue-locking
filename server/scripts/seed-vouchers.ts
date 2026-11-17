import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  const vouchers = await prisma.promotion.findMany({
    where: { type: 'VOUCHER', deletedAt: null },
    select: {
      id: true,
      name: true,
      code: true,
      createdById: true,
      discountType: true,
      discountPercent: true,
      discountAmount: true,
      maxDiscount: true,
      minOrderValue: true,
      isActive: true,
    },
  });

  console.log(`Found ${vouchers.length} existing vouchers:`, vouchers);

  // If no vouchers, let's create appealing vouchers for our 5 luxury sellers!
  // Seller 48: Tiệm May Lụa An Nhiên -> LUAANNHIEN10 (10% off max 500k, min 1M) & FREESHIPLUA (Freeship max 50k, min 500k)
  // Seller 49: Đồ Da Thủ Công Hồn Xưa -> HONXUA15 (15% off max 300k, min 500k)
  // Seller 50: Trang Sức Bạc Tinh Khôi -> BACXINH100K (100k off min 1M)
  // Seller 51: Trà Hương Việt Cổ Truyền -> TRAVIET50K (50k off min 300k) & FREESHIPTRA (Freeship max 40k)
  // Seller 52: Gốm Mộc Sài Gòn -> GOMMOC200K (200k off min 1.5M) & FREESHIPGOM (Freeship max 40k)

  const sellers = await prisma.user.findMany({
    where: {
      email: {
        in: [
          'maison@atelier.com',
          'heritage@oxford.com',
          'chrono@heritage.com',
          'larome@perfume.com',
          'nordic@living.com',
        ],
      },
    },
    select: { id: true, email: true, shopName: true },
  });

  const sellerMap = new Map(sellers.map((s) => [s.email, s.id]));

  const sampleVouchers = [
    {
      email: 'maison@atelier.com',
      code: 'LUAVIP10',
      name: 'Ưu đãi Lụa Tơ Tằm 10%',
      discountType: 'PERCENT' as const,
      discountPercent: 10,
      maxDiscount: 500000,
      minOrderValue: 1000000,
    },
    {
      email: 'maison@atelier.com',
      code: 'FREESHIPLUA',
      name: 'Freeship Toàn Quốc Lụa An Nhiên',
      discountType: 'FREESHIP' as const,
      maxDiscount: 50000,
      minOrderValue: 500000,
    },
    {
      email: 'heritage@oxford.com',
      code: 'DATHUCONG15',
      name: 'Giảm 15% Đồ Da Khâu Tay',
      discountType: 'PERCENT' as const,
      discountPercent: 15,
      maxDiscount: 400000,
      minOrderValue: 500000,
    },
    {
      email: 'chrono@heritage.com',
      code: 'BACXINH100K',
      name: 'Tặng 100K Trang Sức Bạc',
      discountType: 'AMOUNT' as const,
      discountAmount: 100000,
      minOrderValue: 800000,
    },
    {
      email: 'larome@perfume.com',
      code: 'TRAVIET50K',
      name: 'Trà Sen Cổ Truyền Giảm 50K',
      discountType: 'AMOUNT' as const,
      discountAmount: 50000,
      minOrderValue: 300000,
    },
    {
      email: 'larome@perfume.com',
      code: 'FREESHIPTRA',
      name: 'Miễn Phí Giao Hàng Trà Cổ Thụ',
      discountType: 'FREESHIP' as const,
      maxDiscount: 40000,
      minOrderValue: 500000,
    },
    {
      email: 'nordic@living.com',
      code: 'GOMMOC200K',
      name: 'Tri Ân Gốm Mộc Giảm 200K',
      discountType: 'AMOUNT' as const,
      discountAmount: 200000,
      minOrderValue: 1500000,
    },
    {
      email: 'nordic@living.com',
      code: 'FREESHIPGOM',
      name: 'Miễn Phí Giao Gốm Nghệ Thuật',
      discountType: 'FREESHIP' as const,
      maxDiscount: 50000,
      minOrderValue: 1000000,
    },
  ];

  for (const v of sampleVouchers) {
    const sellerId = sellerMap.get(v.email);
    if (!sellerId) continue;
    const existing = await prisma.promotion.findFirst({
      where: { code: v.code },
    });
    if (!existing) {
      await prisma.promotion.create({
        data: {
          name: v.name,
          type: 'VOUCHER',
          code: v.code,
          discountType: v.discountType,
          discountPercent: v.discountPercent ?? 0,
          discountAmount: v.discountAmount ?? null,
          maxDiscount: v.maxDiscount ?? null,
          minOrderValue: v.minOrderValue,
          isActive: true,
          audience: 'ALL',
          createdById: sellerId,
        },
      });
      console.log(`Created voucher ${v.code} for seller ${v.email}`);
    } else {
      console.log(`Voucher ${v.code} already exists.`);
    }
  }

  console.log('Done checking and seeding vouchers!');
}

main().finally(() => prisma.$disconnect());
