/** Admin-only actions: guests get 401, members 403, admins get through. */
import { execFileSync } from "node:child_process";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { setupTempDatabase } from "@/test/sqlite";

const jar = vi.hoisted(() => new Map<string, string>());
const findCityArea = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
}));
vi.mock("@/lib/geocode", () => ({ findCityArea, reverseGeocode: vi.fn() }));

vi.setConfig({ testTimeout: 30_000 }); // the CLI tests start several processes
process.env.AUTH_SECRET = "test-secret";
const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { createSession, getCurrentUser } = await import("@/lib/auth");
const { DELETE: deleteShop, PATCH: patchShop } = await import("@/app/api/shops/[id]/route");
const { DELETE: deleteCity } = await import("@/app/api/cities/[id]/route");
const { DELETE: deleteDistrict } = await import("@/app/api/districts/[id]/route");
const { GET: discover } = await import("@/app/api/discover/route");
const { POST: importPlace } = await import("@/app/api/discover/import/route");
const { DELETE: undoFills } = await import("@/app/api/discover/fills/route");

const req = (method = "GET", body?: unknown) =>
  new NextRequest("http://localhost/api/test?city=Teststadt", { method, body: body ? JSON.stringify(body) : undefined });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function loginAs(who: "admin" | "member" | "guest") {
  jar.clear();
  if (who === "guest") return;
  const u = await prisma.user.findUniqueOrThrow({ where: { name: who } });
  await createSession(u);
}

const users = (...args: string[]) =>
  execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/users.ts", ...args], {
    env: process.env,
    input: "supergeheim\n",
    stdio: ["pipe", "pipe", "pipe"],
  }).toString();

beforeAll(async () => {
  const passwordHash = await bcrypt.hash("supergeheim", 4);
  await prisma.user.create({ data: { name: "admin", email: "a@example.com", passwordHash, isAdmin: true } });
  // The free-text role grants nothing.
  await prisma.user.create({ data: { name: "member", email: "m@example.com", passwordHash, role: "admin" } });
  await prisma.city.create({ data: { id: "c1", name: "Teststadt", slug: "teststadt" } });
  await prisma.district.create({ data: { id: "d1", name: "Mitte", slug: "mitte", cityId: "c1" } });
  await prisma.shop.create({ data: { id: "s1", name: "Test", address: "Teststr. 1", lat: 0, lng: 0, cityId: "c1" } });
});
beforeEach(() => findCityArea.mockReset().mockResolvedValue(null));
afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

const actions: [string, () => Promise<Response>, number][] = [
  ["delete a shop", () => deleteShop(req("DELETE"), ctx("s1")), 200],
  ["delete a district", () => deleteDistrict(req("DELETE"), ctx("d1")), 200],
  ["delete a city", () => deleteCity(req("DELETE"), ctx("c1")), 200],
  ["search for shops", () => discover(req()), 404], // mocked: city unknown
  ["import a shop", () => importPlace(req("POST", {})), 400], // empty entry
  ["undo added values", () => undoFills(), 200],
];

describe("admin-only actions", () => {
  it.each(actions)("guests and members can't %s", async (_name, run) => {
    await loginAs("guest");
    expect((await run()).status).toBe(401);
    await loginAs("member");
    expect((await run()).status).toBe(403);
    expect(findCityArea).not.toHaveBeenCalled();
    expect(await prisma.shop.count()).toBe(1);
  });

  it("members still edit shops", async () => {
    await loginAs("member");
    const res = await patchShop(req("PATCH", { name: "" }), ctx("s1"));
    expect(res.status).toBe(400); // past the permission check
  });

  it.each(actions)("admins can %s", async (_name, run, status) => {
    await loginAs("admin");
    expect((await run()).status).toBe(status);
  });
});

describe("users set-admin", () => {
  it("grants and removes the right, effective for running sessions", async () => {
    await loginAs("member");
    users("set-admin", "--email", "m@example.com");
    expect((await getCurrentUser())?.isAdmin).toBe(true);
    users("set-admin", "--email", "m@example.com", "--remove");
    expect((await getCurrentUser())?.isAdmin).toBe(false);
  });

  it("only the very first account becomes admin on creation", async () => {
    users("create", "--name", "Later", "--email", "l@example.com");
    expect((await prisma.user.findUniqueOrThrow({ where: { name: "Later" } })).isAdmin).toBe(false);
    await prisma.user.deleteMany();
    users("create", "--name", "First", "--email", "f@example.com");
    expect((await prisma.user.findUniqueOrThrow({ where: { name: "First" } })).isAdmin).toBe(true);
  });
});
