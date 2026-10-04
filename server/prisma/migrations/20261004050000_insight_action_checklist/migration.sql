ALTER TABLE "SellerInsightAction"
  ADD COLUMN "acceptedAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3),
  ADD COLUMN "steps" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "SellerInsightAction"
  ADD CONSTRAINT "SellerInsightAction_revision_nonnegative" CHECK ("revision" >= 0),
  ADD CONSTRAINT "SellerInsightAction_steps_array" CHECK (jsonb_typeof("steps") = 'array');
