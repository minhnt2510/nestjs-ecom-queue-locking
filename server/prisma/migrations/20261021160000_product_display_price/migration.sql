-- Giá hiển thị của sản phẩm lấy theo SKU: giá bán = giá SKU thấp nhất đang bán; giá gạch không thấp hơn giá bán.
-- Sửa dữ liệu cũ, nơi giá trên thẻ sản phẩm lệch với giá SKU ở trang chi tiết và giỏ hàng.
UPDATE "Product" p
   SET "virtual_price" = m.min_price,
       "base_price" = GREATEST(p."base_price", m.min_price)
  FROM (SELECT "productId", MIN(price) AS min_price FROM "SKU" WHERE "deletedAt" IS NULL GROUP BY "productId") m
 WHERE p.id = m."productId";
