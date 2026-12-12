-- AlterTable
ALTER TABLE "Rating" ADD COLUMN "orderFilling" TEXT;
ALTER TABLE "Rating" ADD COLUMN "orderNote" TEXT;
ALTER TABLE "Rating" ADD COLUMN "orderSauces" TEXT;
ALTER TABLE "Rating" ADD COLUMN "orderSpice" INTEGER;
ALTER TABLE "Rating" ADD COLUMN "orderToppings" TEXT;

-- CreateTable
CREATE TABLE "OrderPreset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "shopId" TEXT,
    "kind" TEXT NOT NULL,
    "orderFilling" TEXT,
    "orderToppings" TEXT,
    "orderSauces" TEXT,
    "orderSpice" INTEGER,
    "orderNote" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OrderPreset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrderPreset_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "OrderPreset_userId_idx" ON "OrderPreset"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderPreset_userId_shopId_kind_key" ON "OrderPreset"("userId", "shopId", "kind");

