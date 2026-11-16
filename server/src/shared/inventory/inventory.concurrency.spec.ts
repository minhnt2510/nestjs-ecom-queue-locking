import 'dotenv/config';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../services/prisma.service.js';
import { InventoryService } from './inventory.service.js';

/**
 * Kiểm thử đồng thời trên database thật: nhiều giao dịch cùng trừ kho một SKU.
 * Đây là đúng hàm `InventoryService.apply` mà luồng đặt hàng COD/VNPAY gọi trong transaction tạo đơn
 * (order.repository.ts: type SALE, referenceType ORDER).
 *
 * Chỉ chạy khi DB_TEST=1 (cần DATABASE_URL trỏ tới database đã chạy migration; CI có sẵn).
 * Test tự tạo thương hiệu, sản phẩm, SKU riêng và xóa sạch khi xong, không đụng dữ liệu khác.
 */
const run = process.env.DB_TEST === '1' ? describe : describe.skip;

run('kho: nhiều người đặt cùng lúc không làm bán âm (database thật)', () => {
  // Tạo client trong beforeAll để bản bị bỏ qua (không có DB_TEST) không mở kết nối nào.
  let prisma: PrismaService;
  let inventory: InventoryService;
  const stubEvents = { emit: async () => undefined };
  const stubMessages = { t: (key: string) => key };
  const tag = `CONCURRENCY-TEST-${Date.now()}`;
  let brandId = 0;
  let productId = 0;

  async function makeSku(stock: number) {
    const sku = await prisma.sKU.create({
      data: { value: tag, price: 100_000, stock, images: [], productId },
    });
    return sku.id;
  }

  /** Bắn `buyers` giao dịch song song, mỗi giao dịch trừ `qty` cái, mỗi cái là một "đơn" riêng. */
  async function race(
    skuId: number,
    buyers: number,
    qty: number,
    refBase: number,
  ) {
    const results = await Promise.allSettled(
      Array.from({ length: buyers }, (_, i) =>
        prisma.$transaction(
          (tx) =>
            inventory.apply(tx, {
              skuId,
              delta: -qty,
              type: 'SALE',
              referenceType: 'ORDER',
              referenceId: refBase + i,
              reason: tag,
            }),
          // 50 giao dịch xếp hàng chờ kết nối: nới thời gian chờ để lỗi chỉ có thể là "không đủ hàng"
          { maxWait: 30_000, timeout: 30_000 },
        ),
      ),
    );
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected');
    const sku = await prisma.sKU.findUniqueOrThrow({ where: { id: skuId } });
    const movements = await prisma.inventoryMovement.findMany({
      where: { skuId },
    });
    return { ok, failed, stock: sku.stock, movements };
  }

  beforeAll(async () => {
    prisma = new PrismaService();
    inventory = new InventoryService(
      prisma,
      stubEvents as never,
      stubMessages as never,
    );
    await prisma.$connect();
    brandId = (await prisma.brand.create({ data: { logo: tag } })).id;
    productId = (
      await prisma.product.create({
        data: {
          basePrice: 100_000,
          virtualPrice: 100_000,
          sku: tag,
          brandId,
          isPublic: false,
        },
      })
    ).id;
  }, 60_000);

  afterAll(async () => {
    if (!prisma) return;
    const skus = await prisma.sKU.findMany({
      where: { productId },
      select: { id: true },
    });
    const ids = skus.map((s) => s.id);
    await prisma.inventoryMovement.deleteMany({
      where: { skuId: { in: ids } },
    });
    await prisma.sKU.deleteMany({ where: { id: { in: ids } } });
    await prisma.product.deleteMany({ where: { id: productId } });
    await prisma.brand.deleteMany({ where: { id: brandId } });
    await prisma.$disconnect();
  }, 60_000);

  it('50 người cùng mua 1 cái của SKU còn 10: đúng 10 thành công, tồn về 0', async () => {
    const skuId = await makeSku(10);
    const r = await race(skuId, 50, 1, 900_000_000);
    expect(r.ok).toBe(10);
    expect(r.failed).toHaveLength(40);
    for (const f of r.failed)
      expect((f as PromiseRejectedResult).reason).toBeInstanceOf(
        BadRequestException,
      );
    expect(r.stock).toBe(0);
    expect(r.movements).toHaveLength(10);
    expect(r.movements.reduce((s, m) => s + m.quantity, 0)).toBe(-10);
  }, 60_000);

  it('20 người cùng mua 3 cái của SKU còn 10: đúng 3 thành công, còn 1, không bao giờ âm', async () => {
    const skuId = await makeSku(10);
    const r = await race(skuId, 20, 3, 910_000_000);
    expect(r.ok).toBe(3);
    expect(r.stock).toBe(1);
    expect(
      Math.min(...r.movements.map((m) => m.stockAfter)),
    ).toBeGreaterThanOrEqual(0);
  }, 60_000);

  it('cùng một đơn ghi xuất kho hai lần đồng thời: chỉ một lần được ghi', async () => {
    const skuId = await makeSku(10);
    const r = await race(skuId, 1, 1, 920_000_000);
    const again = await Promise.allSettled(
      [0, 1].map(() =>
        prisma.$transaction(
          (tx) =>
            inventory.apply(tx, {
              skuId,
              delta: -1,
              type: 'SALE',
              referenceType: 'ORDER',
              referenceId: 920_000_001,
              reason: tag,
            }),
          { maxWait: 30_000, timeout: 30_000 },
        ),
      ),
    );
    expect(r.ok).toBe(1);
    expect(again.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const sku = await prisma.sKU.findUniqueOrThrow({ where: { id: skuId } });
    expect(sku.stock).toBe(8);
  }, 60_000);
});
