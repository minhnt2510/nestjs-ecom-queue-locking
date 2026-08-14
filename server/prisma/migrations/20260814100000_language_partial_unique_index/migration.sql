-- DropIndex
DROP INDEX "Language_code_key";

-- CreateIndex (partial unique: chỉ 1 bản ghi active cho mỗi code)
CREATE UNIQUE INDEX "Language_code_active_unique" ON "Language" ("code") WHERE "deletedAt" IS NULL;
