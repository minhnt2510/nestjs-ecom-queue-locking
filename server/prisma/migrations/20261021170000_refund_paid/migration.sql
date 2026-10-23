-- Đánh dấu "Đã chuyển tiền hoàn": mã giao dịch, thời điểm và người đánh dấu.
ALTER TABLE "RefundRecord" ADD COLUMN "reference" TEXT;
ALTER TABLE "RefundRecord" ADD COLUMN "paidAt" TIMESTAMP(3);
ALTER TABLE "RefundRecord" ADD COLUMN "paidById" INTEGER;
