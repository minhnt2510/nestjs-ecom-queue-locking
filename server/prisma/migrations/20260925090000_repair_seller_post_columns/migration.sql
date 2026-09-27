-- Local databases may already have these via db push; the migration must be safe in both states.
ALTER TABLE "SellerPost" ADD COLUMN IF NOT EXISTS "isPinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SellerPost" ADD COLUMN IF NOT EXISTS "likesCount" INTEGER NOT NULL DEFAULT 0;
