-- Chi trả cho người bán: trạng thái đã chi / chi lỗi, đợt chi, tài khoản nhận tiền của shop
-- AlterEnum
ALTER TYPE "WalletTransactionType" ADD VALUE 'WITHDRAW_REVERSAL';
ALTER TYPE "WithdrawalStatus" ADD VALUE 'PAID';
ALTER TYPE "WithdrawalStatus" ADD VALUE 'FAILED';

-- CreateEnum
CREATE TYPE "PayoutBatchStatus" AS ENUM ('PROCESSING', 'COMPLETED');

-- AlterTable
ALTER TABLE "WithdrawalRequest" ADD COLUMN     "bankReference" TEXT,
ADD COLUMN     "failureReason" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "payoutBatchId" INTEGER;

-- CreateTable
CREATE TABLE "PayoutBatch" (
    "id" SERIAL NOT NULL,
    "status" "PayoutBatchStatus" NOT NULL DEFAULT 'PROCESSING',
    "totalAmount" BIGINT NOT NULL,
    "itemCount" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PayoutBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopPayoutAccount" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "accountHolder" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopPayoutAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopPayoutAccount_userId_key" ON "ShopPayoutAccount"("userId");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_payoutBatchId_idx" ON "WithdrawalRequest"("payoutBatchId");

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_payoutBatchId_fkey" FOREIGN KEY ("payoutBatchId") REFERENCES "PayoutBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopPayoutAccount" ADD CONSTRAINT "ShopPayoutAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
