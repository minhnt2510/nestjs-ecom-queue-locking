-- UC25: shop khiếu nại yêu cầu trả hàng lên sàn
ALTER TABLE "ReturnRequest" ADD COLUMN "disputedBy" TEXT;
ALTER TABLE "ReturnRequest" ADD COLUMN "disputedFrom" "ReturnStatus";
ALTER TABLE "ReturnRequest" ADD COLUMN "shopDisputeNote" TEXT;
ALTER TABLE "ReturnRequest" ADD COLUMN "shopDisputeImages" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Khiếu nại cũ đều do người mua gửi
UPDATE "ReturnRequest" SET "disputedBy" = 'BUYER' WHERE "disputeNote" IS NOT NULL AND "disputedBy" IS NULL;
