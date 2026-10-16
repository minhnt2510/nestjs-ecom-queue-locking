-- 14/10: phân biệt thao tác của quản trị sàn (ADMIN) với tác vụ hệ thống (SYSTEM) trong lịch sử đơn.
-- Tách riêng migration vì PostgreSQL không cho dùng giá trị enum mới trong cùng transaction vừa thêm nó.
ALTER TYPE "ActorType" ADD VALUE IF NOT EXISTS 'ADMIN';
