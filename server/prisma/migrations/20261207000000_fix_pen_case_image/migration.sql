-- Sửa ảnh dữ liệu mẫu: "Bao Da Đựng Bút Ký Cao Cấp 2 Cây..." đang dùng ảnh giày của bộ leather_bespoke.
-- Ảnh mới: Rich Smith trên Unsplash (https://unsplash.com/photos/MUsfdRfV084), Unsplash License.
-- Chỉ đổi ảnh SKU (ảnh hiển thị của sản phẩm); ảnh đã chụp trong đơn hàng cũ giữ nguyên.
UPDATE "SKU" AS s
SET "image" = '/uploads/products/leather_bespoke/leather_pen_case_01.jpg',
    "updatedAt" = CURRENT_TIMESTAMP
FROM "Product" AS p
WHERE s."productId" = p."id"
  AND p."name" LIKE 'Bao Da Đựng Bút Ký Cao Cấp 2 Cây%';
