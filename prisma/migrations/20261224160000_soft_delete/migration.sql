-- Soft delete: rows stay and get a deletedAt (see src/lib/softDelete.ts). Existing rows are all live.
ALTER TABLE "City" ADD COLUMN "deletedAt" DATETIME;
ALTER TABLE "Shop" ADD COLUMN "deletedAt" DATETIME;
ALTER TABLE "Photo" ADD COLUMN "deletedAt" DATETIME;
ALTER TABLE "Rating" ADD COLUMN "deletedAt" DATETIME;
-- '' while live, the rating's id once deleted: one live rating per shop, person and kind, any number of deleted ones.
ALTER TABLE "Rating" ADD COLUMN "trashKey" TEXT NOT NULL DEFAULT '';
DROP INDEX "Rating_shopId_userId_kind_key";
CREATE UNIQUE INDEX "Rating_shopId_userId_kind_trashKey_key" ON "Rating"("shopId", "userId", "kind", "trashKey");
CREATE INDEX "Photo_filename_idx" ON "Photo"("filename");
