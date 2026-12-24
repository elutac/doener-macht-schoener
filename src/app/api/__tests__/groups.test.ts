import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

type Viewer = { id: string; name: string; email: string; role: string; isAdmin: boolean };
const { cookieStore, currentUser } = vi.hoisted(() => ({
  cookieStore: { set: vi.fn(), get: vi.fn(), delete: vi.fn() },
  currentUser: { value: null as null | { id: string; name: string; email: string; role: string; isAdmin: boolean } },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("@/lib/auth", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/auth")>()),
  getCurrentUser: async () => currentUser.value,
}));

const cleanup = setupTempDatabase();
process.env.AUTH_SECRET = "test-secret";
const { prisma } = await import("@/lib/db");
const { findGroupByInvite, getGroupsOf } = await import("@/lib/groups");
const { INVITE_TTL_MS } = await import("@/lib/invites");
const { getRaterFilter } = await import("@/lib/raterFilter");
const { POST: create } = await import("@/app/api/groups/route");
const { PATCH: rename, DELETE: remove } = await import("@/app/api/groups/[id]/route");
const { POST: renew } = await import("@/app/api/groups/[id]/link/route");
const { DELETE: removeMember } = await import("@/app/api/groups/[id]/members/[userId]/route");
const { POST: join } = await import("@/app/api/groups/join/route");
const { POST: register } = await import("@/app/api/auth/join/route");

const req = (body?: unknown) =>
  new NextRequest("http://localhost/api/test", { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
const at = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

let alex: Viewer, sam: Viewer, mia: Viewer;
let groupId: string, token: string;
const names = async (u: Viewer) => (await getGroupsOf(u.id))[0]?.members.map((m) => m.name);

beforeEach(async () => {
  vi.clearAllMocks();
  await prisma.group.deleteMany();
  await prisma.user.deleteMany();
  [alex, sam, mia] = await Promise.all(
    ["Alex", "Sam", "Mia"].map((name) =>
      prisma.user.create({ data: { name, email: `${name.toLowerCase()}@example.com`, passwordHash: "x" } })
    )
  );
  currentUser.value = alex;
  const res = await create(req({ name: "  Büro   Crew " }));
  expect(res.status).toBe(201);
  groupId = (await res.json()).group.id;
  token = (await getGroupsOf(alex.id))[0].invite!.token;
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

async function joinAs(user: Viewer) {
  currentUser.value = user;
  return join(req({ token }));
}

describe("groups", () => {
  it("need a login and a valid name", async () => {
    expect((await create(req({ name: " " }))).status).toBe(400);
    expect((await create(req({ name: "x".repeat(41) }))).status).toBe(400);
    expect((await create(req(null))).status).toBe(400);
    currentUser.value = null;
    expect((await create(req({ name: "Neu" }))).status).toBe(401);
    expect((await join(req({ token }))).status).toBe(401);
  });

  it("can be joined by several people with the same link, twice without harm", async () => {
    expect((await joinAs(sam)).status).toBe(200);
    expect((await joinAs(sam)).status).toBe(200);
    expect((await joinAs(mia)).status).toBe(200);
    expect(await names(alex)).toEqual(["Alex", "Sam", "Mia"]);
    expect((await getGroupsOf(alex.id))[0].name).toBe("Büro Crew");
  });

  it("reject expired, replaced and malformed links", async () => {
    expect(await findGroupByInvite(token, new Date(Date.now() + INVITE_TTL_MS + 1000))).toBeNull();
    expect((await renew(req(), at({ id: groupId }))).status).toBe(200);
    expect((await joinAs(sam)).status).toBe(410);
    expect((await join(req({ token: 5 }))).status).toBe(410);
    expect(await getGroupsOf(sam.id)).toEqual([]);
  });

  it("are hidden from non-members and managed only by the owner", async () => {
    currentUser.value = mia;
    expect((await renew(req(), at({ id: groupId }))).status).toBe(404);
    expect((await remove(req(), at({ id: groupId }))).status).toBe(404);
    await joinAs(sam);
    expect((await rename(req({ name: "Meins" }), at({ id: groupId }))).status).toBe(403);
    expect((await remove(req(), at({ id: groupId }))).status).toBe(403);
    expect((await removeMember(req(), at({ id: groupId, userId: alex.id }))).status).toBe(403);
    currentUser.value = alex;
    expect((await rename(req({ name: "Neu" }), at({ id: groupId }))).status).toBe(200);
    expect((await getGroupsOf(sam.id))[0].name).toBe("Neu");
  });

  it("invalidate the link when someone is removed", async () => {
    await joinAs(sam);
    currentUser.value = alex;
    expect((await removeMember(req(), at({ id: groupId, userId: sam.id }))).status).toBe(200);
    expect((await getGroupsOf(alex.id))[0].invite).toBeNull();
    expect((await joinAs(sam)).status).toBe(410);
  });

  it("pass management on when the owner leaves and vanish with the last member", async () => {
    await joinAs(sam);
    currentUser.value = alex;
    await removeMember(req(), at({ id: groupId, userId: alex.id }));
    expect((await getGroupsOf(sam.id))[0].ownerId).toBe(sam.id);
    currentUser.value = sam;
    await removeMember(req(), at({ id: groupId, userId: sam.id }));
    expect(await prisma.group.count()).toBe(0);
    expect(await prisma.user.count()).toBe(3);
  });
});

describe("registering through a group link", () => {
  const account = { name: "Neu", email: "neu@example.com", password: "supergeheim" };

  it("creates the account, joins and logs in", async () => {
    expect((await register(req({ ...account, token }))).status).toBe(201);
    expect(cookieStore.set).toHaveBeenCalledOnce();
    expect(await names(alex)).toEqual(["Alex", "Neu"]);
  });

  it("creates nothing for a bad link, a taken name or a taken email", async () => {
    expect((await register(req({ ...account, token: "x".repeat(43) }))).status).toBe(410);
    expect((await register(req({ ...account, token, name: "Sam" }))).status).toBe(409);
    expect((await register(req({ ...account, token, email: "SAM@example.com" }))).status).toBe(409);
    expect(await prisma.user.count()).toBe(3);
    expect(cookieStore.set).not.toHaveBeenCalled();
  });
});

describe("getRaterFilter", () => {
  it("only applies a cookie for the viewer's own group", async () => {
    await joinAs(sam);
    cookieStore.get.mockReturnValue({ value: groupId });
    expect((await getRaterFilter()).ids).toEqual([alex.id, sam.id]);
    currentUser.value = mia;
    expect(await getRaterFilter()).toMatchObject({ ids: null, groups: [] });
    currentUser.value = null;
    expect(await getRaterFilter()).toMatchObject({ ids: null, groups: [] });
  });
});
