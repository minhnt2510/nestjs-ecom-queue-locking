import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log(
    '🔄 Đang cập nhật tên thương hiệu thân thiện và nâng cấp bài đăng...',
  );

  // 1. Cập nhật Seller 1: Tiệm May Lụa An Nhiên
  const seller1 = await prisma.user.findFirst({
    where: { email: 'maison@atelier.com' },
  });
  if (seller1) {
    await prisma.user.update({
      where: { id: seller1.id },
      data: {
        name: 'Tiệm May Lụa An Nhiên',
        shopName: 'Tiệm May Lụa An Nhiên',
      },
    });
    await prisma.shopSetting.updateMany({
      where: { sellerId: seller1.id },
      data: {
        description:
          'Xưởng may đo lụa tơ tằm thủ công, áo dài cách tân và váy đầm thiết kế thanh lịch, gìn giữ nét duyên dáng Việt Nam.',
      },
    });
  }

  // 2. Cập nhật Seller 2: Đồ Da Thủ Công Hồn Xưa
  const seller2 = await prisma.user.findFirst({
    where: { email: 'heritage@oxford.com' },
  });
  if (seller2) {
    await prisma.user.update({
      where: { id: seller2.id },
      data: {
        name: 'Đồ Da Thủ Công Hồn Xưa',
        shopName: 'Đồ Da Thủ Công Hồn Xưa',
      },
    });
    await prisma.shopSetting.updateMany({
      where: { sellerId: seller2.id },
      data: {
        description:
          'Chế tác đồ da mộc thủ công từ da thảo mộc cao cấp. Từng đường kim mũi chỉ khâu tay tinh tế, bền bỉ theo năm tháng.',
      },
    });
  }

  // 3. Cập nhật Seller 3: Trang Sức Bạc Tinh Khôi
  const seller3 = await prisma.user.findFirst({
    where: { email: 'chrono@heritage.com' },
  });
  if (seller3) {
    await prisma.user.update({
      where: { id: seller3.id },
      data: {
        name: 'Trang Sức Bạc Tinh Khôi',
        shopName: 'Trang Sức Bạc Tinh Khôi',
      },
    });
    await prisma.shopSetting.updateMany({
      where: { sellerId: seller3.id },
      data: {
        description:
          'Trang sức bạc 925 thủ công và đá ngọc tự nhiên, thiết kế tối giản, tinh tế cho người yêu phong cách thanh lịch.',
      },
    });
  }

  // 4. Cập nhật Seller 4: Trà Hương Việt Cổ Truyền
  const seller4 = await prisma.user.findFirst({
    where: { email: 'larome@perfume.com' },
  });
  if (seller4) {
    await prisma.user.update({
      where: { id: seller4.id },
      data: {
        name: 'Trà Hương Việt Cổ Truyền',
        shopName: 'Trà Hương Việt Cổ Truyền',
      },
    });
    await prisma.shopSetting.updateMany({
      where: { sellerId: seller4.id },
      data: {
        description:
          'Tuyển chọn các dòng trà sen Tây Hồ ướp bông gạo, Shan Tuyết cổ thụ Hà Giang và trà thảo mộc tự nhiên thơm ngọt thanh tao.',
      },
    });
  }

  // 5. Cập nhật Seller 5: Gốm Mộc Sài Gòn
  const seller5 = await prisma.user.findFirst({
    where: { email: 'nordic@living.com' },
  });
  if (seller5) {
    await prisma.user.update({
      where: { id: seller5.id },
      data: {
        name: 'Gốm Mộc Sài Gòn',
        shopName: 'Gốm Mộc Sài Gòn',
      },
    });
    await prisma.shopSetting.updateMany({
      where: { sellerId: seller5.id },
      data: {
        description:
          'Sản phẩm gốm mộc vuốt tay thủ công men hỏa biến, mang vẻ đẹp tự nhiên, mộc mạc và ấm áp cho không gian sống.',
      },
    });
  }

  // 6. Cập nhật Brand Translations
  const brands = await prisma.brand.findMany({
    include: { translations: true },
  });
  const brandNameMap: Record<string, string> = {
    'Maison de Soie': 'Lụa An Nhiên',
    'Oxford Leather': 'Hồn Xưa Leather',
    'Chrono Horlogerie': 'Bạc Tinh Khôi',
    'Maison de L’Arôme': 'Trà Hương Việt',
    'Nordic Living': 'Gốm Mộc',
  };

  for (const b of brands) {
    for (const t of b.translations) {
      if (brandNameMap[t.name]) {
        await prisma.brandTranslation.update({
          where: { id: t.id },
          data: { name: brandNameMap[t.name] },
        });
      }
    }
  }

  // 7. Cập nhật bài đăng: Ghim bài đặc sắc và sửa nội dung thân thiện
  const posts = await prisma.sellerPost.findMany();
  for (const p of posts) {
    let newContent = p.content;
    let isPinned = false;

    if (p.content.includes('Maison de Soie')) {
      newContent = p.content
        .replace(/Atelier Maison de Soie/g, 'Tiệm May Lụa An Nhiên')
        .replace(/Maison de Soie/g, 'Lụa An Nhiên');
      isPinned = true;
    } else if (p.content.includes('Oxford') || p.content.includes('Tuscany')) {
      newContent = p.content
        .replace(/Oxford & Heritage Craft/g, 'Đồ Da Thủ Công Hồn Xưa')
        .replace(/Oxford & Heritage/g, 'Hồn Xưa Leather');
      isPinned = true;
    } else if (p.content.includes('Chrono') || p.content.includes('Thụy Sĩ')) {
      newContent = p.content
        .replace(/Chrono & Co\. Horlogerie/g, 'Trang Sức Bạc Tinh Khôi')
        .replace(/Chrono & Co\./g, 'Bạc Tinh Khôi');
      isPinned = true;
    } else if (p.content.includes('L’Arôme') || p.content.includes('Grasse')) {
      newContent = p.content
        .replace(/Maison de L’Arôme/g, 'Trà Hương Việt Cổ Truyền')
        .replace(/L’Arôme/g, 'Trà Hương Việt');
      isPinned = true;
    } else if (p.content.includes('Nordic')) {
      newContent = p.content
        .replace(/Nordic Art & Living/g, 'Gốm Mộc Sài Gòn')
        .replace(/Nordic/g, 'Gốm Mộc');
      isPinned = true;
    }

    await prisma.sellerPost.update({
      where: { id: p.id },
      data: {
        content: newContent,
        isPinned,
        likesCount: Math.floor(Math.random() * 45) + 12,
      },
    });
  }

  console.log(
    '✅ Đã cập nhật thành công 5 thương hiệu Việt thân thiện & ghim bài đăng!',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
