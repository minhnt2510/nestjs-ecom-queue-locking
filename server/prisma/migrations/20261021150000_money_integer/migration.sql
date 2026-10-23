-- Chuẩn hóa tiền về số nguyên (đơn vị: đồng). Giá trị cũ được làm tròn, không xóa dữ liệu.
-- Giá và tiền đơn: INTEGER. Ví và rút tiền: BIGINT (số dư ví có thể vượt 2,1 tỷ đồng).

-- 1. Thành tiền thực trả của từng dòng: tính từ giá cũ (còn số lẻ) TRƯỚC khi đổi kiểu.
ALTER TABLE "ProductSKUSnapshot" ADD COLUMN "lineTotal" INTEGER NOT NULL DEFAULT 0;
UPDATE "ProductSKUSnapshot" SET "lineTotal" = ROUND("price" * "quantity")::integer;

ALTER TABLE "PaymentIntentItem" ADD COLUMN "lineTotal" INTEGER NOT NULL DEFAULT 0;
UPDATE "PaymentIntentItem" SET "lineTotal" = ROUND("price" * "quantity")::integer;

-- 2. Giá sản phẩm, SKU, ảnh chụp giá trong đơn và trong giao dịch thanh toán.
ALTER TABLE "Product"
  ALTER COLUMN "base_price" TYPE INTEGER USING ROUND("base_price")::integer,
  ALTER COLUMN "virtual_price" TYPE INTEGER USING ROUND("virtual_price")::integer;

ALTER TABLE "SKU" ALTER COLUMN "price" TYPE INTEGER USING ROUND("price")::integer;

ALTER TABLE "ProductSKUSnapshot"
  ALTER COLUMN "price" TYPE INTEGER USING ROUND("price")::integer,
  ALTER COLUMN "discountAmount" DROP DEFAULT,
  ALTER COLUMN "discountAmount" TYPE INTEGER USING ROUND("discountAmount")::integer,
  ALTER COLUMN "discountAmount" SET DEFAULT 0;

ALTER TABLE "PaymentIntentItem"
  ALTER COLUMN "price" TYPE INTEGER USING ROUND("price")::integer,
  ALTER COLUMN "discountAmount" DROP DEFAULT,
  ALTER COLUMN "discountAmount" TYPE INTEGER USING ROUND("discountAmount")::integer,
  ALTER COLUMN "discountAmount" SET DEFAULT 0;

-- 3. Ví, bút toán ví, yêu cầu rút tiền.
ALTER TABLE "Wallet"
  ALTER COLUMN "balance" DROP DEFAULT,
  ALTER COLUMN "balance" TYPE BIGINT USING ROUND("balance")::bigint,
  ALTER COLUMN "balance" SET DEFAULT 0;

ALTER TABLE "WalletTransaction"
  ALTER COLUMN "amount" TYPE BIGINT USING ROUND("amount")::bigint,
  ALTER COLUMN "balanceAfter" TYPE BIGINT USING ROUND("balanceAfter")::bigint;

ALTER TABLE "WithdrawalRequest" ALTER COLUMN "amount" TYPE BIGINT USING ROUND("amount")::bigint;
