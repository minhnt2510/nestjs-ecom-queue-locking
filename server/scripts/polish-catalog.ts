/**
 * Chuẩn hóa dữ liệu catalog demo (chạy lại nhiều lần không sao):
 *   1. Mỗi xưởng một thương hiệu riêng, logo monogram đúng ngành (thay brand #32 không tên, logo ảnh trang sức)
 *   2. Sửa phân loại sai ngành (bao da chìa khóa ô tô có "Cỡ giày (EU)", vòng tay có "Men gốm"...)
 *   3. Viết lại mô tả sản phẩm: câu chuyện chế tác, thông số, đóng gói, bảo quản, bảo hành & đổi trả
 *
 *   npx tsx scripts/polish-catalog.ts            # áp dụng
 *   npx tsx scripts/polish-catalog.ts --dry-run  # chỉ in thay đổi
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { storedVariants } from '../src/domain/repositories/product.includes.js';
import {
  BRANDS,
  brandLogoSvg,
  buildDescription,
  leadOf,
} from './catalog-content.js';

const DRY = process.argv.includes('--dry-run');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

/** Logo cần có ở cả frontend (public/) lẫn backend (uploads/) vì hai nơi đều phục vụ đường dẫn /uploads/... */
const LOGO_DIRS = [
  join(process.cwd(), 'uploads', 'brands'),
  join(process.cwd(), '..', 'client', 'my-app', 'public', 'uploads', 'brands'),
];

interface VariantFix {
  /** Tên sản phẩm bắt đầu bằng chuỗi này */
  product: string;
  variant: string;
  rename?: string;
  options: Array<[from: string, to: string]>;
}

const CERAMIC = [
  'Men Hỏa Biến Men Ngọc (Cao 26cm)',
  'Men Tro Nung Củi Cổ (Cao 32cm)',
  'Men Rêu Loang Nâu Trầm Độc Bản (Cao 38cm)',
] as const;
const TEA_BOX = [
  'Hộp Thiếc 100g Thử Vị',
  'Hộp Gỗ Hương 250g Cao Cấp',
  'Bộ Quà Tặng Sơn Mài 500g Thượng Hạng',
] as const;
const BRACELET: Array<[string, string]> = [
  [CERAMIC[0], 'Size S (cổ tay 14–15 cm)'],
  [CERAMIC[1], 'Size M (cổ tay 15–16 cm)'],
  [CERAMIC[2], 'Size L (cổ tay 16–17,5 cm)'],
];
const teaBoxTo = (a: string, b: string, c: string): Array<[string, string]> => [
  [TEA_BOX[0], a],
  [TEA_BOX[1], b],
  [TEA_BOX[2], c],
];

const VARIANT_FIXES: VariantFix[] = [
  {
    product: 'Bao Da Chìa Khóa Ô Tô',
    variant: 'Cỡ giày (EU)',
    rename: 'Dòng xe',
    // Không dùng " / " trong giá trị: đó là dấu phân cách các lựa chọn trong nhãn SKU
    options: [
      ['Size 39', 'Toyota – Lexus'],
      ['Toyota / Lexus', 'Toyota – Lexus'],
      ['Size 40', 'Honda'],
      ['Size 41', 'Mazda'],
      ['Size 42', 'Hyundai – Kia'],
      ['Hyundai / Kia', 'Hyundai – Kia'],
      ['Size 43', 'VinFast'],
    ],
  },
  {
    product: 'Vòng Tay Bạc Bản Rộng',
    variant: 'Men gốm & Kích thước',
    rename: 'Cỡ vòng tay',
    options: BRACELET,
  },
  {
    product: 'Vòng Bạc Khắc Thần Chú',
    variant: 'Men gốm & Kích thước',
    rename: 'Cỡ vòng tay',
    options: BRACELET,
  },
  {
    product: 'Nhẫn Cặp Đôi Bạc',
    variant: 'Kích thước',
    rename: 'Ni nhẫn (Nam – Nữ)',
    options: [
      ['Bản 48cm Cabin Size (Du lịch 2-3 ngày)', 'Nam ni 18 – Nữ ni 12'],
      ['Bản 54cm Mở Rộng (Công tác 4-5 ngày)', 'Nam ni 20 – Nữ ni 14'],
    ],
  },
  {
    product: 'Nhẫn Cặp Đôi Bạc',
    variant: 'Màu da',
    rename: 'Màu bạc',
    options: [
      ['Nâu Bò Pull-Up Vintage', 'Bạc trắng xi bóng'],
      ['Nâu Cà Phê Cháy', 'Bạc xi đen cổ điển'],
    ],
  },
  {
    product: 'Đồng Hồ Cơ Lộ Máy Skeleton',
    variant: 'Màu tròng kính',
    rename: 'Mặt số & Dây đeo',
    options: [
      ['Tròng Đen Khói Chống UV400', 'Mặt Lộ Máy Dây Da Đen'],
      ['Tròng Xanh Rêu Polarized', 'Mặt Lộ Máy Dây Da Nâu Cá Sấu'],
      ['Tròng Tráng Gương Ánh Bạc', 'Mặt Lộ Máy Dây Thép 316L'],
    ],
  },
  {
    product: 'Bao Da Đựng Bút Ký',
    variant: 'Màu thân bút',
    rename: 'Màu da',
    options: [
      ['Vàng Gold 24K Hoàng Gia', 'Nâu Bò Sáp'],
      ['Bạc Platinum Sang Trọng', 'Đen Tuyền Classic'],
      ['Đen Nhám Viền Vàng', 'Xanh Rêu Sáp'],
    ],
  },
  {
    product: 'Bao Da Đựng Bút Ký',
    variant: 'Cỡ ngòi & Màu mực',
    rename: 'Kiểu nắp',
    options: [
      ['Ngòi 0.5mm Mực Đen', 'Nắp gài nút đồng'],
      ['Ngòi 0.7mm Mực Xanh', 'Nắp từ tính'],
    ],
  },
  {
    product: 'Bộ Khay Xông Trầm Hương',
    variant: 'Dung tích',
    rename: 'Quy cách',
    options: [
      ['Chai Mini 10ml Dùng Thử', 'Khay kèm 20 nụ trầm thử'],
      ['Chai 50ml Tiêu Chuẩn', 'Khay kèm 50 g trầm Kỳ Nam'],
      ['Chai 100ml Extrait Fullbox', 'Bộ quà hộp gỗ kèm 100 g trầm'],
    ],
  },
  {
    product: 'Kính Râm Tròn Steampunk',
    variant: 'Quy cách đóng gói',
    rename: 'Màu tròng kính',
    options: teaBoxTo(
      'Tròng Đen Khói Chống UV400',
      'Tròng Trà Gradient',
      'Tròng Tráng Gương Ánh Bạc',
    ),
  },
  {
    product: 'Kính Phi Công Aviator Vàng Đồng',
    variant: 'Quy cách đóng gói',
    rename: 'Màu tròng kính',
    options: teaBoxTo(
      'Tròng Trà Polarized',
      'Tròng Xanh Rêu Polarized',
      'Tròng Đen Khói Chống UV400',
    ),
  },
  {
    product: 'Áo Sơ Mi Denim Mềm',
    variant: 'Vòng eo (Size)',
    rename: 'Kích cỡ',
    options: [
      ['Size 29 (Eo 74-76cm)', 'Size S'],
      ['Size 30 (Eo 77-79cm)', 'Size M'],
      ['Size 31 (Eo 80-82cm)', 'Size L'],
      ['Size 32 (Eo 83-86cm)', 'Size XL'],
    ],
  },
  {
    product: 'Áo Sơ Mi Denim Mềm',
    variant: 'Màu sắc',
    options: [
      ['Xám Tro Than', 'Xanh Chàm Indigo'],
      ['Nâu Be Cổ Điển', 'Xanh Bạc Màu Light Wash'],
    ],
  },
  {
    product: 'Thảm Dệt Tay Sợi Len Cừu',
    variant: 'Men gốm & Kích thước',
    rename: 'Kích thước thảm',
    options: [
      [CERAMIC[0], '120 × 170 cm'],
      [CERAMIC[1], '160 × 230 cm'],
      [CERAMIC[2], '200 × 300 cm'],
    ],
  },
  {
    product: 'Tách Trà Gốm Thủ Công',
    variant: 'Quy cách đóng gói',
    rename: 'Quy cách',
    options: teaBoxTo(
      '1 tách lẻ',
      'Bộ 2 tách kèm hộp gỗ',
      'Bộ 6 tách kèm khay tre',
    ),
  },
  {
    product: 'Bộ Đĩa Gốm Ăn Dặm',
    variant: 'Quy cách đóng gói',
    rename: 'Quy cách',
    options: teaBoxTo('Bộ 3 đĩa', 'Bộ 6 đĩa', 'Bộ 12 đĩa kèm hộp quà'),
  },
  {
    product: 'Ấm Trà Đất Nung',
    variant: 'Quy cách đóng gói',
    rename: 'Dung tích ấm',
    options: teaBoxTo(
      '150 ml (1–2 người)',
      '250 ml (3–4 người)',
      'Bộ ấm 250 ml kèm 4 chén',
    ),
  },
  {
    product: 'Khay Trà Bằng Đá Tự Nhiên',
    variant: 'Quy cách đóng gói',
    rename: 'Kích thước khay',
    options: teaBoxTo('30 × 20 cm', '40 × 25 cm', '50 × 30 cm kèm hộp gỗ'),
  },
  // Ảnh sản phẩm là đầm champagne; phân loại màu cũ lại là đỏ Burgundy
  {
    product: 'Đầm Lụa Dạ Hội Satin Silk',
    variant: 'Màu sắc',
    options: [['Đỏ Rượu Burgundy', 'Champagne Ánh Ngọc Trai']],
  },
];

async function main() {
  const vi = await prisma.language.findFirstOrThrow({
    where: { code: 'vi', deletedAt: null },
  });
  console.log(DRY ? '— DRY RUN: không ghi dữ liệu —' : '— Áp dụng thay đổi —');

  // 1. Thương hiệu theo xưởng
  const houseBrandIds: number[] = [];
  for (const def of BRANDS) {
    const logo = `/uploads/brands/${def.slug}.svg`;
    if (!DRY) {
      for (const dir of LOGO_DIRS) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, `${def.slug}.svg`), brandLogoSvg(def), 'utf8');
      }
    }
    const existing = await prisma.brandTranslation.findFirst({
      where: {
        name: def.name,
        languageId: vi.id,
        deletedAt: null,
        brand: { deletedAt: null },
      },
      select: { brandId: true },
    });
    let brandId = existing?.brandId;
    if (!DRY) {
      if (brandId) {
        await prisma.brand.update({ where: { id: brandId }, data: { logo } });
        await prisma.brandTranslation.updateMany({
          where: { brandId, languageId: vi.id },
          data: { description: def.description },
        });
      } else {
        const created = await prisma.brand.create({
          data: {
            logo,
            translations: {
              create: {
                languageId: vi.id,
                name: def.name,
                description: def.description,
              },
            },
          },
        });
        brandId = created.id;
      }
    }
    const moved = brandId
      ? DRY
        ? await prisma.product.count({
            where: {
              createdById: def.shopId,
              deletedAt: null,
              brandId: { not: brandId },
            },
          })
        : (
            await prisma.product.updateMany({
              where: { createdById: def.shopId, brandId: { not: brandId } },
              data: { brandId },
            })
          ).count
      : await prisma.product.count({
          where: { createdById: def.shopId, deletedAt: null },
        });
    if (brandId) houseBrandIds.push(brandId);
    console.log(
      `  ✓ Thương hiệu "${def.name}" (#${brandId ?? 'mới'}): ${moved} sản phẩm chuyển sang`,
    );
  }
  // Ẩn thương hiệu giữ chỗ (không tên, không còn sản phẩm) — không đụng thương hiệu admin tạo có tên
  if (!DRY) {
    const retired = await prisma.brand.updateMany({
      where: {
        id: { notIn: houseBrandIds },
        deletedAt: null,
        products: { none: {} },
        translations: { none: { deletedAt: null } },
      },
      data: { deletedAt: new Date() },
    });
    console.log(`  ✓ Ẩn ${retired.count} thương hiệu giữ chỗ không tên`);
  }

  // 2. Phân loại sai ngành
  const touchedProducts = new Set<number>();
  for (const fix of VARIANT_FIXES) {
    const products = await prisma.product.findMany({
      where: {
        deletedAt: null,
        translations: {
          some: { name: { startsWith: fix.product }, deletedAt: null },
        },
      },
      select: { id: true, variants: true },
    });
    for (const p of products) {
      const variants = storedVariants(p.variants);
      let touched = false;
      for (const v of variants) {
        if (
          ![fix.variant, ...(fix.rename ? [fix.rename] : [])].includes(v.name)
        )
          continue;
        let changed = 0;
        for (const [from, to] of fix.options) {
          const opt = v.options.find((o) => o.value === from);
          if (!opt) continue;
          changed++;
          opt.value = to;
        }
        const renamed = !!fix.rename && v.name !== fix.rename;
        const oldName = v.name;
        if (renamed) v.name = fix.rename!;
        if (changed || renamed) {
          touched = true;
          console.log(
            `  ✓ #${p.id} ${fix.product}: "${oldName}"${renamed ? ` → "${fix.rename}"` : ''}, ${changed} lựa chọn`,
          );
        }
      }
      if (touched) {
        touchedProducts.add(p.id);
        if (!DRY)
          await prisma.product.update({
            where: { id: p.id },
            data: { variants: variants as never },
          });
      }
    }
  }
  // Nhãn SKU = các lựa chọn theo thứ tự phân loại, nối bằng " / " (đúng định dạng đang dùng toàn catalog)
  for (const productId of touchedProducts) {
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { variants: true },
    });
    const valueById = new Map(
      storedVariants(product.variants).flatMap((v) =>
        v.options.map((o) => [o.id, o.value] as const),
      ),
    );
    const skus = await prisma.sKU.findMany({
      where: { productId, deletedAt: null },
    });
    for (const sku of skus) {
      const value = sku.optionIds
        .map((id) => valueById.get(id))
        .filter((v): v is string => !!v)
        .join(' / ');
      if (value && value !== sku.value && !DRY)
        await prisma.sKU.update({ where: { id: sku.id }, data: { value } });
    }
  }

  // 3. Mô tả sản phẩm
  const products = await prisma.product.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      translations: {
        where: { languageId: vi.id, deletedAt: null },
        select: { id: true, name: true, description: true },
      },
      categoryIds: true,
      variants: true,
    },
    orderBy: { id: 'asc' },
  });
  let rewritten = 0;
  for (const p of products) {
    const t = p.translations[0];
    if (!t || !p.categoryIds[0]) continue;
    const description = buildDescription({
      id: p.id,
      name: t.name,
      categoryId: p.categoryIds[0],
      lead: leadOf(t.description),
      variants: storedVariants(p.variants).map((v) => ({
        name: v.name,
        options: v.options.map((o) => o.value),
      })),
    });
    if (description === t.description) continue;
    rewritten++;
    if (!DRY) {
      await prisma.$transaction([
        prisma.productTranslation.update({
          where: { id: t.id },
          data: { description },
        }),
        prisma.product.update({
          where: { id: p.id },
          data: { contentVersion: { increment: 1 } },
        }),
      ]);
    }
  }
  console.log(`  ✓ Viết lại mô tả ${rewritten}/${products.length} sản phẩm`);
  if (DRY) {
    const sample = products.find((p) => p.id === 137);
    const t = sample?.translations[0];
    if (sample && t && sample.categoryIds[0]) {
      console.log('\n— Mẫu mô tả #137 —\n');
      console.log(
        buildDescription({
          id: sample.id,
          name: t.name,
          categoryId: sample.categoryIds[0],
          lead: leadOf(t.description),
          variants: storedVariants(sample.variants).map((v) => ({
            name: v.name,
            options: v.options.map((o) => o.value),
          })),
        }),
      );
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
