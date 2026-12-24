/** The admins migration makes the first, never-invited account the only admin. */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 30_000 }); // runs the Prisma CLI several times

const MIGRATION = "20261224160000_admins";
const dir = mkdtempSync(join(tmpdir(), "doener-admin-migration-"));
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

it("picks the oldest account that did not join through an invite", async () => {
  cpSync("prisma/schema.prisma", schema);
  const all = readdirSync("prisma/migrations");
  const copy = (m: string) => cpSync(join("prisma/migrations", m), join(dir, "migrations", m), { recursive: true });
  all.filter((m) => m < MIGRATION || m.endsWith(".toml")).forEach(copy);
  prisma(["migrate", "deploy"]);
  prisma(
    ["db", "execute", "--stdin"],
    `
    INSERT INTO "User" ("id","name","email","passwordHash","createdAt") VALUES
      ('z','First','f@x','x','2026-09-28 10:00:00'),
      ('a','Second','s@x','x','2026-09-28 10:00:01'),
      ('i','Invited','i@x','x','2026-01-01 10:00:00');
    INSERT INTO "Invite" ("id","tokenHash","createdById","expiresAt","usedAt","usedById")
      VALUES ('inv','h','z','2026-12-31 00:00:00','2026-12-13 00:00:00','i');
    `
  );
  all.filter((m) => m >= MIGRATION).forEach(copy);
  prisma(["migrate", "deploy"]);

  const client = new PrismaClient({ datasourceUrl: url });
  try {
    const admins = await client.user.findMany({ where: { isAdmin: true }, select: { name: true } });
    expect(admins).toEqual([{ name: "First" }]);
  } finally {
    await client.$disconnect();
  }
});
