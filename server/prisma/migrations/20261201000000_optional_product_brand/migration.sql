-- Thương hiệu sản phẩm thành tùy chọn: hàng thủ công, hàng tự làm không cần chọn thương hiệu.
ALTER TABLE "Product" ALTER COLUMN "brandId" DROP NOT NULL;
