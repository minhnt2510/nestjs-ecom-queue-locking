ALTER TABLE "StudioAsset" ADD COLUMN "designId" TEXT, ADD COLUMN "designVersion" INTEGER;
ALTER TABLE "StudioJob" ADD COLUMN "action" TEXT NOT NULL DEFAULT 'GENERATE_BACKGROUND',
 ADD COLUMN "designId" TEXT, ADD COLUMN "designVersion" INTEGER,
 ADD COLUMN "inputJson" JSONB, ADD COLUMN "resultJson" JSONB,
 ADD COLUMN "usageJson" JSONB, ADD COLUMN "actualCostVnd" INTEGER;
ALTER TABLE "StudioBudgetEntry" ADD COLUMN "actualCostVnd" INTEGER;
CREATE TABLE "StudioDesign" (
 "id" TEXT PRIMARY KEY, "shopId" INTEGER NOT NULL REFERENCES "User"("id") ON UPDATE CASCADE,
 "name" TEXT NOT NULL, "productId" INTEGER REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "sourceAssetId" TEXT REFERENCES "StudioAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version">0), "document" JSONB NOT NULL,
 "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "StudioDesign_shopId_deletedAt_updatedAt_idx" ON "StudioDesign"("shopId","deletedAt","updatedAt");
ALTER TABLE "StudioJob" ADD CONSTRAINT "StudioJob_designId_fkey" FOREIGN KEY ("designId") REFERENCES "StudioDesign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "StudioDesignRevision" (
 "id" TEXT PRIMARY KEY, "designId" TEXT NOT NULL REFERENCES "StudioDesign"("id") ON UPDATE CASCADE,
 "version" INTEGER NOT NULL, "name" TEXT NOT NULL, "productId" INTEGER, "sourceAssetId" TEXT,
 "document" JSONB NOT NULL, "source" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "StudioDesignRevision_designId_version_key" ON "StudioDesignRevision"("designId","version");
CREATE TABLE "StudioRevisionAsset" (
 "revisionId" TEXT NOT NULL REFERENCES "StudioDesignRevision"("id") ON UPDATE CASCADE,
 "assetId" TEXT NOT NULL REFERENCES "StudioAsset"("id") ON UPDATE CASCADE,
 PRIMARY KEY ("revisionId","assetId")
);
CREATE INDEX "StudioRevisionAsset_assetId_idx" ON "StudioRevisionAsset"("assetId");
CREATE TABLE "StudioTemplate" (
 "id" TEXT PRIMARY KEY, "shopId" INTEGER NOT NULL REFERENCES "User"("id") ON UPDATE CASCADE,
 "name" TEXT NOT NULL, "document" JSONB NOT NULL, "deletedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StudioTemplate_shopId_deletedAt_createdAt_idx" ON "StudioTemplate"("shopId","deletedAt","createdAt");
CREATE TABLE "StudioTemplateAsset" (
 "templateId" TEXT NOT NULL REFERENCES "StudioTemplate"("id") ON UPDATE CASCADE,
 "assetId" TEXT NOT NULL REFERENCES "StudioAsset"("id") ON UPDATE CASCADE,
 PRIMARY KEY ("templateId","assetId")
);
CREATE INDEX "StudioTemplateAsset_assetId_idx" ON "StudioTemplateAsset"("assetId");
CREATE TABLE "StudioBrandKit" (
 "shopId" INTEGER PRIMARY KEY REFERENCES "User"("id") ON UPDATE CASCADE,
 "logoAssetId" TEXT REFERENCES "StudioAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "colors" JSONB NOT NULL, "font" TEXT NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE FUNCTION studio_revision_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'Studio design revisions are append-only'; END;
$$;
CREATE TRIGGER "StudioDesignRevision_immutable" BEFORE UPDATE OR DELETE ON "StudioDesignRevision"
 FOR EACH ROW EXECUTE FUNCTION studio_revision_immutable();
