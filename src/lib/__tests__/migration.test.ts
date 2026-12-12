/**
 * The Service rename + weighted overall migration keeps old scores and
 * recomputes Rating.overall exactly like computeOverall does today.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { computeOverall } from "@/lib/scoring";

const MIGRATION = "20261212200000_service_weighted_overall";
const dir = mkdtempSync(join(tmpdir(), "doener-migration-"));
const url = `file:${join(dir, "test.db")}`;
const schema = join(dir, "schema.prisma");

function prisma(...args: string[]) {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", ...args, "--schema", schema], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(MIGRATION, () => {
  it("renames freundlichkeit to service and reweights stored overalls", async () => {
    cpSync("prisma/schema.prisma", schema);
    const all = readdirSync("prisma/migrations");
    // Migrations up to (not including) this one, as the database looked before it.
    for (const m of all) if (m < MIGRATION) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prisma("migrate", "deploy");

    // Ratings as stored before the change, with the old equal-weight overall.
    const old = [
      { id: "r1", g: 2.5, p: 3, f: 5, a: 5, l: 5 },
      { id: "r2", g: 4.5, p: 3.5, f: 2, a: 2, l: 2 },
      { id: "r3", g: 5, p: 4.5, f: 4, a: 3.5, l: 0.5 },
    ];
    const values = old
      .map((r, i) => `('${r.id}','s1','u${i}','normal',${r.a},${r.f},${r.l},${r.p},${r.g},${(r.g + r.p + r.f + r.a + r.l) / 5})`)
      .join(",");
    execFileSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "db", "execute", "--stdin", "--schema", schema],
      {
        env: { ...process.env, DATABASE_URL: url },
        stdio: "pipe",
        input: `
          INSERT INTO "City" ("id","name","slug") VALUES ('c1','Teststadt','teststadt');
          INSERT INTO "Shop" ("id","name","address","lat","lng","cityId") VALUES ('s1','Test','Teststr. 1',0,0,'c1');
          INSERT INTO "User" ("id","name","email","passwordHash") VALUES ('u0','A','a@x','x'),('u1','B','b@x','x'),('u2','C','c@x','x');
          INSERT INTO "Rating" ("id","shopId","userId","kind","ambiente","freundlichkeit","lage","preisLeistung","geschmack","overall","updatedAt")
          VALUES ${values.replace(/\)/g, ",CURRENT_TIMESTAMP)")};
        `,
      }
    );

    for (const m of all) if (m >= MIGRATION) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prisma("migrate", "deploy");

    const client = new PrismaClient({ datasourceUrl: url });
    try {
      const rows = await client.rating.findMany({ orderBy: { id: "asc" } });
      expect(rows.map((r) => r.service)).toEqual(old.map((r) => r.f));
      for (const r of rows) {
        expect(r.overall).toBe(
          computeOverall({ geschmack: r.geschmack, preisLeistung: r.preisLeistung, service: r.service, ambiente: r.ambiente, lage: r.lage })
        );
      }
      expect(rows.map((r) => r.overall)).toEqual([3.4, 3.45, 4.15]);
    } finally {
      await client.$disconnect();
    }
  });
});
