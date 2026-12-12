/** The order migration only adds columns/tables: existing ratings survive unchanged. */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";

const MIGRATION = "20261212220000_rating_order";
const dir = mkdtempSync(join(tmpdir(), "doener-order-migration-"));
const url = `file:${join(dir, "test.db")}`;
const schema = join(dir, "schema.prisma");

function prisma(args: string[], input?: string) {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", ...args, "--schema", schema], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
    input,
  });
}

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe(MIGRATION, () => {
  it("keeps existing ratings and leaves their order empty", async () => {
    cpSync("prisma/schema.prisma", schema);
    const later = readdirSync("prisma/migrations").filter((m) => m >= MIGRATION);
    for (const m of readdirSync("prisma/migrations"))
      if (!later.includes(m)) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prisma(["migrate", "deploy"]);
    prisma(
      ["db", "execute", "--stdin"],
      `
      INSERT INTO "City" ("id","name","slug") VALUES ('c1','Teststadt','teststadt');
      INSERT INTO "Shop" ("id","name","address","lat","lng","cityId") VALUES ('s1','Test','Teststr. 1',0,0,'c1');
      INSERT INTO "User" ("id","name","email","passwordHash") VALUES ('u1','A','a@x','x');
      INSERT INTO "Rating" ("id","shopId","userId","kind","ambiente","service","lage","preisLeistung","geschmack","overall","priceEuro","comment","updatedAt")
      VALUES ('r1','s1','u1','veggie',3,4,5,4.5,5,4.6,7.5,'lecker',CURRENT_TIMESTAMP);
      `
    );

    for (const m of later) cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
    prisma(["migrate", "deploy"]);

    const client = new PrismaClient({ datasourceUrl: url });
    try {
      const r = await client.rating.findUniqueOrThrow({ where: { id: "r1" } });
      expect(r).toMatchObject({
        kind: "veggie",
        geschmack: 5,
        overall: 4.6,
        priceEuro: 7.5,
        comment: "lecker",
        orderFilling: null,
        orderToppings: null,
        orderSauces: null,
        orderSpice: null,
      });
      expect(await client.orderPreset.count()).toBe(0);
    } finally {
      await client.$disconnect();
    }
  });
});
