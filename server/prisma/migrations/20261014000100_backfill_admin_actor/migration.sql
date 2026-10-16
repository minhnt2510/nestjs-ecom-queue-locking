-- 14/10: lịch sử cũ do tài khoản admin thao tác từng được ghi SYSTEM; chuyển sang ADMIN.
-- Chỉ đổi dòng có actorId là tài khoản thuộc vai trò ADMIN; tác vụ hệ thống thật (actorId rỗng, IPN VNPAY) giữ nguyên.
UPDATE "OrderHistory" h
SET "actorType" = 'ADMIN'
FROM "User" u
JOIN "Role" r ON r."id" = u."roleId"
WHERE h."actorType" = 'SYSTEM'
  AND h."actorId" = u."id"
  AND r."name" = 'ADMIN';
