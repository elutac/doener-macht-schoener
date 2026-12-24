import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { setupTempDatabase } from "@/test/sqlite";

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
const { prisma } = await import("@/lib/db");
const { createInvite } = await import("@/lib/invites");
const { verifyCredentials } = await import("@/lib/auth");
const { POST: redeem } = await import("@/app/api/auth/invite/route");
const { POST: changePassword } = await import("@/app/api/auth/password/route");
const { GET: listInvites, POST: postInvite } = await import("@/app/api/invites/route");
const { DELETE: revokeInvite } = await import("@/app/api/invites/[id]/route");

process.env.AUTH_SECRET = "test-secret";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

let alex: { id: string; name: string; email: string; role: string; isAdmin: boolean };

beforeAll(async () => {
  const u = await prisma.user.create({
    data: { name: "Alex", email: "Alex@Example.com", passwordHash: await bcrypt.hash("altpasswort", 4) },
  });
  alex = { id: u.id, name: u.name, email: u.email, role: u.role, isAdmin: u.isAdmin };
});

beforeEach(async () => {
  vi.clearAllMocks();
  currentUser.value = alex;
  await prisma.invite.deleteMany();
  await prisma.user.deleteMany({ where: { id: { not: alex.id } } });
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

describe("invite API", () => {
  it("requires a login to create or list invites", async () => {
    currentUser.value = null;
    expect((await postInvite()).status).toBe(401);
    expect((await listInvites()).status).toBe(401);
  });

  it("returns a one-time link and lists it without the token", async () => {
    const res = await postInvite();
    expect(res.status).toBe(201);
    const { invite } = await res.json();
    expect(invite.path).toMatch(/^\/invite\/[A-Za-z0-9_-]{43}$/);

    const list = await (await listInvites()).json();
    expect(list.invites).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain(invite.path.split("/").pop());
  });

  it("revokes only unused invites", async () => {
    const { id, token } = await createInvite(alex.id);
    const ctx = { params: Promise.resolve({ id }) };
    expect((await revokeInvite(req({}), ctx)).status).toBe(200);
    expect((await revokeInvite(req({}), ctx)).status).toBe(404);
    expect((await redeem(req({ token, name: "Kemal", email: "k@example.com", password: "supergeheim" }))).status).toBe(410);
  });
});

describe("POST /api/auth/invite", () => {
  it("creates the account, logs the new user in and burns the link", async () => {
    const { token } = await createInvite(alex.id);
    const body = { token, name: "Kemal", email: "Kemal@Example.com", password: "supergeheim" };
    const res = await redeem(req(body));
    expect(res.status).toBe(201);
    expect(cookieStore.set).toHaveBeenCalledWith("doener_session", expect.any(String), expect.anything());
    expect(await verifyCredentials("kemal@example.com", "supergeheim")).toMatchObject({ name: "Kemal" });

    const again = await redeem(req({ ...body, name: "Other", email: "o@example.com" }));
    expect(again.status).toBe(410);
  });

  it("validates input before touching the invite", async () => {
    const { token } = await createInvite(alex.id);
    const res = await redeem(req({ token, name: "Kemal", email: "k@example.com", password: "kurz" }));
    expect(res.status).toBe(400);
    expect((await redeem(req({ token: "bogus", name: "K", email: "k@example.com", password: "supergeheim" }))).status).toBe(410);
  });
});

describe("POST /api/auth/password", () => {
  it("requires a login", async () => {
    currentUser.value = null;
    expect((await changePassword(req({ currentPassword: "altpasswort", newPassword: "neuespasswort" }))).status).toBe(401);
  });

  it("rejects a wrong current password", async () => {
    const res = await changePassword(req({ currentPassword: "falsch", newPassword: "neuespasswort" }));
    expect(res.status).toBe(403);
    expect(await verifyCredentials("Alex@Example.com", "altpasswort")).not.toBeNull();
  });

  it("rejects a too short new password", async () => {
    expect((await changePassword(req({ currentPassword: "altpasswort", newPassword: "kurz" }))).status).toBe(400);
  });

  it("changes the password", async () => {
    const res = await changePassword(req({ currentPassword: "altpasswort", newPassword: "neuespasswort" }));
    expect(res.status).toBe(200);
    expect(await verifyCredentials("Alex@Example.com", "altpasswort")).toBeNull();
    // Older mixed-case emails still log in, also when typed in lowercase.
    expect(await verifyCredentials("alex@example.com", "neuespasswort")).toMatchObject({ name: "Alex" });
  });
});
