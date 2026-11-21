-- Sửa dữ liệu demo cũ: một số đơn do script tạo dữ liệu mẫu ghi thành tiền = 0
-- (OrderItem.lineTotal và Order.subtotal/total bằng 0 dù đơn giá có giá trị).
-- Chạy một lần, chạy lại không đổi gì thêm:
--   docker exec -i khoaluan-postgres psql -U nguyentanminh -d nestjs_ecom_KhoaLuanTotNghiep < scripts/fix-zero-order-totals.sql
BEGIN;

UPDATE "OrderItem"
   SET "lineTotal" = "price" * "quantity"
 WHERE "lineTotal" = 0 AND "price" > 0;

UPDATE "Order" o
   SET "subtotal" = s.sum_lines,
       "total"    = s.sum_lines - o."discount" + o."shippingFee"
  FROM (SELECT "orderId", SUM("lineTotal")::int AS sum_lines FROM "OrderItem" GROUP BY "orderId") s
 WHERE s."orderId" = o."id"
   AND o."total" = 0
   AND s.sum_lines > 0;

COMMIT;
