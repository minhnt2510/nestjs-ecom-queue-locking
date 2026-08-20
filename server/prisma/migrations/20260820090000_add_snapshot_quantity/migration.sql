-- Lưu số lượng theo từng snapshot SKU để tính tiền và hoàn kho chính xác
ALTER TABLE "ProductSKUSnapshot" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
