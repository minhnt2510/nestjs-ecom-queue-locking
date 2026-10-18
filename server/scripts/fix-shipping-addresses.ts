import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Fixing shop pickup locations and user address provinceCode...');

  const shopsMap: Record<string, { provinceCode: string; address: string }> = {
    'maison@atelier.com': { provinceCode: 'HA_NOI', address: 'Số 12 Phố Tràng Tiền, Quận Hoàn Kiếm, Hà Nội' },
    'heritage@oxford.com': { provinceCode: 'HA_NOI', address: 'Số 88 Hàng Gai, Quận Hoàn Kiếm, Hà Nội' },
    'chrono@heritage.com': { provinceCode: 'DA_NANG', address: 'Số 15 Lê Duẩn, Quận Hải Châu, Đà Nẵng' },
    'larome@perfume.com': { provinceCode: 'LAM_DONG', address: 'Đồi Chè Cầu Đất, TP. Đà Lạt, Lâm Đồng' },
    'nordic@living.com': { provinceCode: 'HO_CHI_MINH', address: 'Số 42 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh' },
  };

  for (const [email, info] of Object.entries(shopsMap)) {
    const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (user) {
      await prisma.shopSetting.upsert({
        where: { sellerId: user.id },
        update: {
          pickupProvinceCode: info.provinceCode,
          pickupAddress: info.address,
        },
        create: {
          sellerId: user.id,
          pickupProvinceCode: info.provinceCode,
          pickupAddress: info.address,
        },
      });
      console.log(`Updated shop for ${email} (SellerId: ${user.id}) -> ${info.provinceCode}`);
    }
  }

  // Also update any other shops that might not have pickupProvinceCode
  const allShopSettings = await prisma.shopSetting.findMany({ where: { pickupProvinceCode: null } });
  for (const s of allShopSettings) {
    await prisma.shopSetting.update({
      where: { id: s.id },
      data: { pickupProvinceCode: 'HO_CHI_MINH', pickupAddress: 'Quận 1, TP. Hồ Chí Minh' },
    });
    console.log(`Fallback-updated shopSetting #${s.id} -> HO_CHI_MINH`);
  }

  // Update user addresses
  const updatedAddrs = await prisma.userAddress.updateMany({
    where: {
      OR: [
        { provinceCode: null },
        { provinceCode: '' },
      ],
    },
    data: {
      provinceCode: 'HO_CHI_MINH',
    },
  });
  console.log(`Updated ${updatedAddrs.count} user addresses with provinceCode = HO_CHI_MINH`);

  console.log('✅ Done fixing shop settings and user addresses!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
