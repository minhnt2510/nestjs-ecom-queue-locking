-- DropIndex
DROP INDEX "User_email_key";

-- CreateIndex (partial unique: chỉ email chưa xoá mềm là unique)
CREATE UNIQUE INDEX "User_email_active_unique" ON "User"("email") WHERE "deletedAt" IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_totpSecret_key" ON "User"("totpSecret");
