-- "Freundlichkeit" becomes "Service" (Freundlichkeit & Wartezeit). Same scores, new name.
ALTER TABLE "Rating" RENAME COLUMN "freundlichkeit" TO "service";

-- Overall is now weighted: Geschmack 40 %, Preis-Leistung 30 %, Service/Ambiente/Lage 10 % each.
-- Must match CATEGORIES in src/lib/scoring.ts (checked by src/lib/__tests__/migration.test.ts).
UPDATE "Rating"
SET "overall" = ROUND(0.4 * "geschmack" + 0.3 * "preisLeistung" + 0.1 * "service" + 0.1 * "ambiente" + 0.1 * "lage", 2);
