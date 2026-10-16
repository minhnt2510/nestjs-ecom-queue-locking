-- GĐ3: trạng thái đơn "Giao thất bại". Tách riêng: PostgreSQL không cho dùng giá trị enum mới trong cùng transaction vừa thêm.
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'DELIVERY_FAILED';
