-- Cities & districts. Existing shops keep their free-text city: every distinct
-- city name becomes a City row (shops without a city land in "Unbekannt").
-- CreateTable
CREATE TABLE "City" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "lat" REAL,
    "lng" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "District" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "District_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Backfill cities from the old free-text column
INSERT INTO "City" ("id", "name", "slug", "lat", "lng")
SELECT
    'c' || lower(hex(randomblob(12))),
    MIN(cname),
    lower(replace(replace(replace(replace(replace(replace(replace(trim(MIN(cname)),'ä','ae'),'ö','oe'),'ü','ue'),'Ä','ae'),'Ö','oe'),'Ü','ue'),' ','-')),
    AVG("lat"),
    AVG("lng")
FROM (
    SELECT COALESCE(NULLIF(trim("city"), ''), 'Unbekannt') AS cname, "lat", "lng" FROM "Shop"
)
GROUP BY lower(cname);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Shop" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "districtId" TEXT,
    "lat" REAL NOT NULL,
    "lng" REAL NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Shop_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Shop_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "District" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Shop" ("address", "createdAt", "id", "lat", "lng", "name", "notes", "cityId")
SELECT s."address", s."createdAt", s."id", s."lat", s."lng", s."name", s."notes", c."id"
FROM "Shop" s
JOIN "City" c ON lower(c."name") = lower(COALESCE(NULLIF(trim(s."city"), ''), 'Unbekannt'));
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
CREATE INDEX "Shop_cityId_idx" ON "Shop"("cityId");
CREATE INDEX "Shop_districtId_idx" ON "Shop"("districtId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "City_name_key" ON "City"("name");

-- CreateIndex
CREATE UNIQUE INDEX "City_slug_key" ON "City"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "District_cityId_slug_key" ON "District"("cityId", "slug");
