/**
 * Gives a test file its own migrated SQLite database. Call before importing
 * anything that uses "@/lib/db" (i.e. use dynamic imports after this).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function setupTempDatabase(): () => void {
  const dir = mkdtempSync(join(tmpdir(), "doener-test-"));
  const url = `file:${join(dir, "test.db")}`;
  process.env.DATABASE_URL = url;
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "ignore",
  });
  delete (globalThis as { prisma?: unknown }).prisma;
  return () => rmSync(dir, { recursive: true, force: true });
}
