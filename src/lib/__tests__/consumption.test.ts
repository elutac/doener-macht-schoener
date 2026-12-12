/**
 * Vor Ort / Mitnahme / Lieferung: optional per rating, validated on input,
 * filterable, and added by a migration that keeps every existing rating.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import {
  consumptionBreakdown,
  consumptionLabel,
  filterByConsumption,
  ratedCategories,
  parseConsumption,
  parseConsumptionFilter,
} from "@/lib/consumption";
import { parseRatingFields } from "@/lib/ratingInput";
import { computeOverall, effectiveWeights } from "@/lib/scoring";

const scores = { geschmack: 4, preisLeistung: 3.5, service: 4, ambiente: 3, lage: 4 };

describe("parseConsumption", () => {
  it("accepts the three options and treats missing/empty as not stated", () => {
    expect(parseConsumption("vor_ort")).toEqual({ ok: true, value: "vor_ort" });
    expect(parseConsumption("mitnahme")).toEqual({ ok: true, value: "mitnahme" });
    expect(parseConsumption("lieferung")).toEqual({ ok: true, value: "lieferung" });
    expect(parseConsumption(null)).toEqual({ ok: true, value: null });
    expect(parseConsumption(undefined)).toEqual({ ok: true, value: null });
    expect(parseConsumption("")).toEqual({ ok: true, value: null });
  });

  it("rejects anything else", () => {
    expect(parseConsumption("drive-in").ok).toBe(false);
    expect(parseConsumption(1).ok).toBe(false);
  });
});

describe("parseRatingFields with consumption", () => {
  it("stores the chosen option", () => {
    const r = parseRatingFields({ ...scores, consumption: "lieferung" });
    expect(r.ok && r.data.consumption).toBe("lieferung");
  });

  it("clears it when sent as null", () => {
    const r = parseRatingFields({ ...scores, consumption: null });
    expect(r.ok && "consumption" in r.data && r.data.consumption).toBeNull();
  });

  it("leaves the stored value alone when the request doesn't mention it (older open tabs)", () => {
    const r = parseRatingFields({ ...scores });
    expect(r.ok && "consumption" in r.data).toBe(false);
  });

  it("rejects unknown values with a German message", () => {
    const r = parseRatingFields({ ...scores, consumption: "abholung" });
    expect(r).toEqual({ ok: false, error: "Ungültige Angabe für Vor Ort / Mitnahme / Lieferung" });
  });

  it("vor Ort and not stated rate all five categories", () => {
    for (const consumption of ["vor_ort", null]) {
      const r = parseRatingFields({ ...scores, consumption });
      expect(r.ok && r.data).toMatchObject({ ...scores, overall: computeOverall(scores) });
    }
  });

  it("Mitnahme drops Ambiente: stored as null, weights rescaled", () => {
    const r = parseRatingFields({ ...scores, consumption: "mitnahme" });
    // (4·40 + 3.5·30 + 4·10 + 4·10) / 90 = 3.83
    expect(r.ok && r.data).toMatchObject({ ambiente: null, service: 4, lage: 4, overall: 3.83 });
  });

  it("Lieferung drops Ambiente and Service, even if the form sent them", () => {
    const r = parseRatingFields({ ...scores, ambiente: 1, service: 1, consumption: "lieferung" });
    // (4·40 + 3.5·30 + 4·10) / 80 = 3.81
    expect(r.ok && r.data).toMatchObject({ ambiente: null, service: null, overall: 3.81 });
  });

  it("does not require the dropped categories", () => {
    const rest = { geschmack: scores.geschmack, preisLeistung: scores.preisLeistung, lage: scores.lage };
    expect(parseRatingFields({ ...rest, consumption: "lieferung" }).ok).toBe(true);
    expect(parseRatingFields({ ...rest, service: 4, consumption: "mitnahme" }).ok).toBe(true);
    expect(parseRatingFields({ ...rest, consumption: "mitnahme" })).toEqual({ ok: false, error: "Ungültige Bewertung für service" });
    expect(parseRatingFields({ ...rest, consumption: "vor_ort" }).ok).toBe(false);
  });

  it("an edit that doesn't send consumption uses the stored one", () => {
    const rest = { geschmack: scores.geschmack, preisLeistung: scores.preisLeistung, lage: scores.lage };
    const r = parseRatingFields({ ...rest }, "lieferung");
    expect(r.ok && r.data).toMatchObject({ ambiente: null, service: null, overall: 3.81 });
    expect(r.ok && "consumption" in r.data).toBe(false);
    // Switching back to vor Ort requires all five again.
    expect(parseRatingFields({ ...rest, consumption: "vor_ort" }, "lieferung").ok).toBe(false);
  });
});

describe("ratedCategories", () => {
  it("maps each way of eating to the categories that count", () => {
    expect(ratedCategories("vor_ort")).toEqual(["geschmack", "preisLeistung", "service", "ambiente", "lage"]);
    expect(ratedCategories(null)).toEqual(["geschmack", "preisLeistung", "service", "ambiente", "lage"]);
    expect(ratedCategories("mitnahme")).toEqual(["geschmack", "preisLeistung", "service", "lage"]);
    expect(ratedCategories("lieferung")).toEqual(["geschmack", "preisLeistung", "lage"]);
  });

  it("rescales the remaining weights to 100 %", () => {
    const w = effectiveWeights(ratedCategories("lieferung"));
    expect(w.geschmack).toBeCloseTo(0.5);
    expect(w.preisLeistung).toBeCloseTo(0.375);
    expect(w.lage).toBeCloseTo(0.125);
    expect(w.ambiente).toBeUndefined();
  });
});

describe("filter and labels", () => {
  const ratings = [
    { id: "a", consumption: "vor_ort", overall: 4, priceEuro: 7 },
    { id: "b", consumption: "mitnahme", overall: 3, priceEuro: 6 },
    { id: "c", consumption: "mitnahme", overall: 4, priceEuro: null },
    { id: "d", consumption: null, overall: 2, priceEuro: 5 },
  ];

  it("filters by option, 'all' keeps everything", () => {
    expect(filterByConsumption(ratings, "all").map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
    expect(filterByConsumption(ratings, "mitnahme").map((r) => r.id)).toEqual(["b", "c"]);
    expect(filterByConsumption(ratings, "lieferung")).toEqual([]);
  });

  it("reads the URL filter safely", () => {
    expect(parseConsumptionFilter("lieferung")).toBe("lieferung");
    expect(parseConsumptionFilter(undefined)).toBe("all");
    expect(parseConsumptionFilter("quatsch")).toBe("all");
    expect(parseConsumptionFilter(["mitnahme", "vor_ort"])).toBe("all");
  });

  it("labels known values only", () => {
    expect(consumptionLabel("mitnahme")).toBe("🥡 Mitnahme");
    expect(consumptionLabel(null)).toBeNull();
    expect(consumptionLabel("x")).toBeNull();
  });

  it("breaks stats down per option and counts unstated ratings", () => {
    const { stats, unset } = consumptionBreakdown(ratings);
    expect(unset).toBe(1);
    expect(stats.map((s) => [s.key, s.count, s.avgOverall, s.avgPrice])).toEqual([
      ["vor_ort", 1, 4, 7],
      ["mitnahme", 2, 3.5, 6],
      ["lieferung", 0, null, null],
    ]);
  });
});

const MIGRATION = "20261212210000_rating_consumption";
const dir = mkdtempSync(join(tmpdir(), "doener-consumption-"));
const url = `file:${join(dir, "test.db")}`;
const schema = join(dir, "schema.prisma");
const prismaCli = (args: string[], input?: string) =>
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", ...args, "--schema", schema], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
    input,
  });

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(MIGRATION, () => {
  it("keeps existing ratings and photos untouched, consumption unset, Ambiente/Service now optional", async () => {
    cpSync("prisma/schema.prisma", schema);
    const all = readdirSync("prisma/migrations").filter((m) => m !== "migration_lock.toml");
    for (const m of all) if (m < MIGRATION) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prismaCli(["migrate", "deploy"]);
    prismaCli(
      ["db", "execute", "--stdin"],
      `
        INSERT INTO "City" ("id","name","slug") VALUES ('c1','Teststadt','teststadt');
        INSERT INTO "Shop" ("id","name","address","lat","lng","cityId") VALUES ('s1','Test','Teststr. 1',0,0,'c1');
        INSERT INTO "User" ("id","name","email","passwordHash") VALUES ('u1','A','a@x','x');
        INSERT INTO "Rating" ("id","shopId","userId","kind","ambiente","service","lage","preisLeistung","geschmack","overall","priceEuro","comment","updatedAt")
        VALUES ('r1','s1','u1','normal',3,4,4,3.5,4,3.8,7.5,'lecker',CURRENT_TIMESTAMP);
        INSERT INTO "Photo" ("id","filename","shopId","ratingId") VALUES ('p1','a.jpg','s1','r1');
      `
    );

    for (const m of all) if (m >= MIGRATION) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prismaCli(["migrate", "deploy"]);

    const client = new PrismaClient({ datasourceUrl: url });
    try {
      const [r] = await client.rating.findMany();
      expect(r).toMatchObject({
        id: "r1", ambiente: 3, service: 4, lage: 4, preisLeistung: 3.5, geschmack: 4,
        overall: 3.8, priceEuro: 7.5, comment: "lecker", consumption: null,
      });
      expect((await client.photo.findUnique({ where: { id: "p1" } }))?.ratingId).toBe("r1");
      // Ambiente/Service can now be left unrated.
      await client.rating.update({ where: { id: "r1" }, data: { consumption: "lieferung", ambiente: null, service: null } });
      expect(await client.rating.findUnique({ where: { id: "r1" } })).toMatchObject({ consumption: "lieferung", ambiente: null, service: null });
      // Deleting the rating still keeps the photo (FK survived the table rebuild).
      await client.rating.delete({ where: { id: "r1" } });
      expect((await client.photo.findUnique({ where: { id: "p1" } }))?.ratingId).toBeNull();
    } finally {
      await client.$disconnect();
    }
  });
});
