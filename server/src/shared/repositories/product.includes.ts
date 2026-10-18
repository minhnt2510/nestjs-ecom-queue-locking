import { Prisma } from '../../../generated/prisma/client.js';
import { getCurrentLang } from '../language/language-context.js';

export const getProductIncludes = () => ({
  translations: { where: { deletedAt: null, language: { code: getCurrentLang() } }, include: { language: true } },
  variants: {
    where: { deletedAt: null },
    orderBy: { id: 'asc' },
    include: { options: { where: { deletedAt: null }, orderBy: { id: 'asc' } } },
  },
  skus: {
    where: { deletedAt: null },
    orderBy: { id: 'asc' },
    include: {
      variantOptions: { include: { variantOption: { include: { variant: true } } } },
    },
  },
  categories: { include: { category: { include: { translations: { where: { deletedAt: null, language: { code: getCurrentLang() } } } } } } },
  brand: { include: { translations: { where: { deletedAt: null, language: { code: getCurrentLang() } } } } },
  createdBy: {
    select: {
      id: true,
      shopName: true,
      avatar: true,
      shopSetting: {
        select: {
          logo: true,
          vacationMode: true,
          pickupAddress: true,
          pickupProvinceCode: true,
        },
      },
    },
  },
} satisfies Prisma.ProductInclude);

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: ReturnType<typeof getProductIncludes>;
}>;

