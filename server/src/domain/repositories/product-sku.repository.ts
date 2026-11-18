import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { storedVariants, type StoredVariant } from './product.includes.js';
import { InventoryService } from '../inventory/inventory.service.js';
import {
  ProductSkuInput,
  ProductVariantInput,
  optionIdMatrix,
  toStoredVariants,
} from './product.types.js';

function nextVariantId(variants: StoredVariant[]) {
  return (
    Math.max(
      0,
      ...variants.flatMap((v) => [v.id, ...v.options.map((o) => o.id)]),
    ) + 1
  );
}

/** Ghi SKU của sản phẩm: tạo mới, cập nhật theo phân loại, kiểm mã SKU người bán không trùng. */
@Injectable()
export class ProductSkuRepository {
  constructor(private readonly inventory: InventoryService) {}

  async updateSkus(
    tx: Prisma.TransactionClient,
    productId: number,
    variants: ProductVariantInput[],
    inputs: ProductSkuInput[],
    ownerId: number,
  ) {
    if (!inputs.length)
      throw new BadRequestException('Sản phẩm cần ít nhất một SKU.');
    const existing = await tx.sKU.findMany({
      where: { productId, deletedAt: null },
    });
    const retained = new Set<number>();
    const combinations = new Set<string>();
    const resolved = inputs.map((input) => {
      const refs = [...input.optionRefs].sort(
        (a, b) => a.variantIndex - b.variantIndex,
      );
      if (
        refs.length !== variants.length ||
        refs.some(
          (ref, index) =>
            ref.variantIndex !== index ||
            !variants[index]?.options[ref.optionIndex],
        )
      ) {
        throw new BadRequestException(
          'Lựa chọn phân loại của SKU không hợp lệ.',
        );
      }
      const combination = JSON.stringify(refs);
      if (combinations.has(combination))
        throw new BadRequestException('SKU trùng tổ hợp phân loại.');
      combinations.add(combination);
      // Older clients omit IDs: retain only an unambiguous exact value match.
      const matches = existing.filter((sku) =>
        input.id !== undefined
          ? sku.id === input.id
          : sku.value === input.value,
      );
      if (
        (input.id !== undefined && matches.length !== 1) ||
        matches.length > 1
      ) {
        throw new BadRequestException(
          'SKU không thuộc sản phẩm hoặc không xác định được. Hãy tải lại.',
        );
      }
      const current = matches[0];
      if (current && retained.has(current.id))
        throw new BadRequestException('ID SKU bị gửi trùng.');
      if (current) retained.add(current.id);
      return { input, current };
    });

    const now = new Date();
    const product = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      select: { variants: true },
    });
    const currentVariants = storedVariants(product.variants);
    const unchanged =
      JSON.stringify(
        currentVariants.map((v) => ({
          name: v.name,
          options: v.options.map((o) => ({ value: o.value })),
        })),
      ) === JSON.stringify(variants);
    let stored = currentVariants;
    if (!unchanged) {
      // Phân loại đổi: cấp id mới (tiếp nối id cũ) để SKU đã xóa không trỏ nhầm lựa chọn mới.
      stored = toStoredVariants(variants, nextVariantId(currentVariants));
      await tx.product.update({
        where: { id: productId },
        data: { variants: stored as unknown as Prisma.InputJsonValue },
      });
    }
    const optionIds = optionIdMatrix(stored);
    await tx.sKU.updateMany({
      where: { productId, deletedAt: null, id: { notIn: [...retained] } },
      data: { deletedAt: now },
    });

    for (const { input, current } of resolved) {
      let skuId: number;
      const fields = {
        value: input.value,
        price: input.price,
        image: input.image ?? null,
        optionIds: [...input.optionRefs]
          .sort((a, b) => a.variantIndex - b.variantIndex)
          .map((ref) => optionIds[ref.variantIndex][ref.optionIndex]),
      };
      if (current) {
        // Unchanged stock must not overwrite a purchase made after opening the form.
        const changeStock =
          input.expectedStock !== undefined &&
          input.stock !== input.expectedStock;
        if (
          input.expectedStock === undefined &&
          input.stock !== current.stock
        ) {
          throw new ConflictException(
            'Tồn kho đã thay đổi. Tải lại sản phẩm trước khi điều chỉnh.',
          );
        }
        const updated = await tx.sKU.updateMany({
          where: { id: current.id, deletedAt: null },
          data: fields,
        });
        if (updated.count !== 1)
          throw new ConflictException(
            'Tồn kho đã thay đổi. Tải lại sản phẩm trước khi điều chỉnh.',
          );
        skuId = current.id;
        // Sửa tồn trong form đi qua sổ kho, kèm điều kiện tồn đang thấy (GĐ1.7).
        if (changeStock) {
          await this.inventory.apply(tx, {
            skuId,
            delta: input.stock - input.expectedStock!,
            type: 'ADJUST',
            referenceType: 'PRODUCT',
            expectedStock: input.expectedStock,
            actorId: ownerId,
            reason: 'Sửa tồn trong form sản phẩm',
          });
        }
      } else {
        const created = await tx.sKU.create({
          data: {
            ...fields,
            productId,
            stock: input.stock,
          },
        });
        skuId = created.id;
        await this.inventory.recordInitial(tx, skuId, input.stock, ownerId);
      }
    }
  }

  async createSkus(
    tx: Prisma.TransactionClient,
    productId: number,
    variantOptionIds: number[][],
    skus: ProductSkuInput[],
    ownerId: number,
  ) {
    if (skus.length === 0) return;

    await tx.sKU.createMany({
      data: skus.map((s) => ({
        value: s.value,
        price: s.price,
        stock: s.stock,
        image: s.image ?? null,
        optionIds: [...s.optionRefs]
          .sort((a, b) => a.variantIndex - b.variantIndex)
          .flatMap((ref) => {
            const id = variantOptionIds[ref.variantIndex]?.[ref.optionIndex];
            return id === undefined ? [] : [id];
          }),
        productId,
      })),
    });

    const createdSkus = await tx.sKU.findMany({
      where: { productId },
      orderBy: { id: 'asc' },
    });
    // Tồn ban đầu vào sổ kho để luôn đúng: stock = tổng movement (GĐ1.7).
    for (const sku of createdSkus) {
      await this.inventory.recordInitial(tx, sku.id, sku.stock, ownerId);
    }
  }
}
