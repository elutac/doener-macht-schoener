-- Vor Ort / Mitnahme / Lieferung per rating (optional, existing ratings stay NULL = not stated).
-- Ambiente and Service become nullable: they are not rated for Mitnahme/Lieferung
-- (see SKIPPED_CATEGORIES in src/lib/consumption.ts). Existing scores and overalls are copied unchanged.
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Rating" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "ambiente" REAL,
    "service" REAL,
    "lage" REAL NOT NULL,
    "preisLeistung" REAL NOT NULL,
    "geschmack" REAL NOT NULL,
    "overall" REAL NOT NULL,
    "consumption" TEXT,
    "priceEuro" REAL,
    "comment" TEXT,
    "visitedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Rating_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Rating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Rating" ("ambiente", "comment", "createdAt", "geschmack", "id", "kind", "lage", "overall", "preisLeistung", "priceEuro", "service", "shopId", "updatedAt", "userId", "visitedAt") SELECT "ambiente", "comment", "createdAt", "geschmack", "id", "kind", "lage", "overall", "preisLeistung", "priceEuro", "service", "shopId", "updatedAt", "userId", "visitedAt" FROM "Rating";
DROP TABLE "Rating";
ALTER TABLE "new_Rating" RENAME TO "Rating";
CREATE UNIQUE INDEX "Rating_shopId_userId_kind_key" ON "Rating"("shopId", "userId", "kind");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

