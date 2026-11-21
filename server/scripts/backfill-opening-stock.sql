-- Ghi bút toán tồn đầu kỳ cho các SKU có tồn kho nhưng chưa có dòng sổ kho tương ứng
-- (dữ liệu nạp bằng seed/script ghi thẳng SKU.stock). Sau khi chạy, trang "Công việc nền"
-- của admin báo "SKU lệch sổ kho = 0". Chạy lại nhiều lần vẫn an toàn.
--   docker exec -i <container_db> psql -U <user> -d <db> < scripts/backfill-opening-stock.sql
INSERT INTO "InventoryMovement" ("skuId", "type", "quantity", "refType", "refId", "createdAt")
SELECT s."id", 'ADJUST', s."stock" - COALESCE(SUM(m."quantity"), 0), 'OPENING', s."id", NOW()
  FROM "SKU" s
  LEFT JOIN "InventoryMovement" m ON m."skuId" = s."id"
 GROUP BY s."id", s."stock"
HAVING s."stock" <> COALESCE(SUM(m."quantity"), 0)
ON CONFLICT ("type", "refType", "refId", "skuId") DO NOTHING;
