import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function check() {
  const products = await prisma.product.findMany({
    include: { translations: true, skus: true, categories: { include: { category: { include: { translations: true } } } } }
  });
  console.log('=== TẤT CẢ SẢN PHẨM TRONG DATABASE ===');
  for (const p of products) {
    const name = p.translations[0]?.name || 'Không tên';
    const cat = p.categories[0]?.category.translations[0]?.name || 'Không danh mục';
    const skuImages = p.skus[0]?.images || [];
    console.log(`[ID: ${p.id}] [${cat}] ${name}`);
    console.log(`  SKU Images count: ${Array.isArray(skuImages) ? skuImages.length : 0}`);
    if (Array.isArray(skuImages) && skuImages.length > 0) {
      console.log(`  Ảnh đại diện hiện tại: ${skuImages[0]}`);
    }
  }

  const posts = await prisma.sellerPost.findMany({
    include: { seller: true }
  });
  console.log('\n=== TẤT CẢ SELLER POSTS TRONG DATABASE ===');
  for (const post of posts) {
    console.log(`[Post ID: ${post.id}] Type: ${post.type} | Shop: ${post.seller.shopName || post.seller.name}`);
    console.log(`  Images count: ${post.images.length}`);
    if (post.images.length > 0) {
      console.log(`  Ảnh 1: ${post.images[0]}`);
    }
  }

  await prisma.$disconnect();
}
check();
