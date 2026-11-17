-- Cột không còn được đọc/ghi ở đâu: chống trùng yêu cầu thanh toán đã dùng Order.checkoutKey.
ALTER TABLE "PaymentIntent" DROP COLUMN "idempotencyKey";
