-- AlterTable
ALTER TABLE "User" ADD COLUMN     "parentSellerId" INTEGER;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_parentSellerId_fkey" FOREIGN KEY ("parentSellerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
