import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('--- Checking CuratorShowcaseItem ---');
  const items = await prisma.curatorShowcaseItem.findMany();
  console.log('Found showcase items:', items);

  for (const it of items) {
    if (it.curatorNote && (it.curatorNote.includes('?') || it.curatorNote.includes(''))) {
      console.log(`Corrupted note in #${it.id}: ${it.curatorNote}`);
      let cleanNote = it.curatorNote;
      if (it.curatorNote.includes('Nordic') || it.curatorNote.includes('g?m') || it.curatorNote.includes('gốm') || it.curatorNote.includes('men')) {
        cleanNote = 'Bộ ấm chén men tro hỏa biến nung củi 72h của xưởng gốm Nordic Art & Living, đỉnh cao thưởng trà!';
      } else {
        cleanNote = cleanNote.replace(/\?/g, '').trim();
      }
      await prisma.curatorShowcaseItem.update({
        where: { id: it.id },
        data: { curatorNote: cleanNote },
      });
      console.log(`Updated #${it.id} to: ${cleanNote}`);
    }
  }

  // Also check CuratorProfile bio & niche
  const profiles = await prisma.curatorProfile.findMany();
  for (const p of profiles) {
    const updateData: any = {};
    if (p.bio && (p.bio.includes('?') || p.bio.includes(''))) {
      console.log(`Corrupted bio in profile #${p.id}: ${p.bio}`);
      updateData.bio = 'Chuyên gia phong cách sống và thẩm mỹ thủ công đương đại. Tuyển chọn các tác phẩm tinh hoa từ các xưởng thủ công Việt Nam.';
    }
    if (p.niche && p.niche.includes('?')) {
      console.log(`Corrupted niche in profile #${p.id}: ${p.niche}`);
      updateData.niche = 'Gốm & Lụa Việt Nam';
    }
    if (Object.keys(updateData).length > 0) {
      await prisma.curatorProfile.update({
        where: { id: p.id },
        data: updateData,
      });
      console.log(`Updated profile #${p.id} with:`, updateData);
    }
  }

  console.log('✅ Font fixes complete!');
}

main().finally(() => prisma.$disconnect());
