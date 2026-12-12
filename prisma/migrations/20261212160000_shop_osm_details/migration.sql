-- AlterTable
ALTER TABLE "Shop" ADD COLUMN "openingHours" TEXT;
ALTER TABLE "Shop" ADD COLUMN "osmId" TEXT;
ALTER TABLE "Shop" ADD COLUMN "phone" TEXT;
ALTER TABLE "Shop" ADD COLUMN "website" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Shop_osmId_key" ON "Shop"("osmId");

