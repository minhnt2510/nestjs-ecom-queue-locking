import { Prisma } from '../../../generated/prisma/client.js';

export const productIncludes = {
  translations: { where: { deletedAt: null }, include: { language: true } },
  variants: {
    where: { deletedAt: null },
    include: { options: { where: { deletedAt: null } } },
  },
  skus: {
    where: { deletedAt: null },
    include: {
      variantOptions: { include: { variantOption: { include: { variant: true } } } },
    },
  },
  categories: { include: { category: { include: { translations: { where: { deletedAt: null } } } } } },
  brand: { include: { translations: { where: { deletedAt: null } } } },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productIncludes;
}>;
