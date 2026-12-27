import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The app is open to anyone via invite links — no personal names in shipped code or docs. */
const ROOT = join(__dirname, "..", "..", "..");
const SCAN = ["src", "prisma", "README.md", "users.sh"];
// overture-doener.json: names of real shops, they may contain any first name.
const SKIP = /(__tests__|node_modules|migrations|overture-doener\.json|\.db$)/;

function files(p: string): string[] {
  if (SKIP.test(p)) return [];
  return statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => files(join(p, f))) : [p];
}

describe("generic branding", () => {
  it("contains no hardcoded names of the original two users", () => {
    const hits = SCAN.flatMap((p) => files(join(ROOT, p))).filter((f) => /elias|johanna/i.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
