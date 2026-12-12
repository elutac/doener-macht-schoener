-- Stadtbezirke: optional grouping of districts (Stadtteile) within a city.
-- CreateTable
CREATE TABLE "Borough" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Borough_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_District" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "boroughId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "District_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "District_boroughId_fkey" FOREIGN KEY ("boroughId") REFERENCES "Borough" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_District" ("cityId", "createdAt", "id", "name", "slug") SELECT "cityId", "createdAt", "id", "name", "slug" FROM "District";
DROP TABLE "District";
ALTER TABLE "new_District" RENAME TO "District";
CREATE INDEX "District_boroughId_idx" ON "District"("boroughId");
CREATE UNIQUE INDEX "District_cityId_slug_key" ON "District"("cityId", "slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Borough_cityId_slug_key" ON "Borough"("cityId", "slug");
