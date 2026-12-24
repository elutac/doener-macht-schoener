import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { setupTempDatabase } from "@/test/sqlite";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
}));

process.env.AUTH_SECRET = "test-secret";
const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { COOKIE_NAME, getCurrentUser } = await import("@/lib/auth");
const { POST: login } = await import("@/app/api/auth/login/route");
const { POST: changePassword } = await import("@/app/api/auth/password/route");

const post = (body: unknown, ip = "1.1.1.1") =>
  new NextRequest("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
  });
const creds = { email: "alex@example.com", password: "altpasswort" };
let id: string;

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(creds.password, 4);
  id = (await prisma.user.create({ data: { name: "Alex", email: creds.email, passwordHash } })).id;
});
beforeEach(() => jar.clear());
afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

describe("sessions", () => {
  it("rejects signed tokens without a password stamp", async () => {
    const token = await new SignJWT({ id }).setProtectedHeader({ alg: "HS256" }).sign(new TextEncoder().encode("test-secret"));
    jar.set(COOKIE_NAME, token);
    expect(await getCurrentUser()).toBeNull();
  });

  it("end on other devices when the password changes, but not on this one", async () => {
    expect((await login(post(creds))).status).toBe(200);
    const other = jar.get(COOKIE_NAME)!;
    expect(await getCurrentUser()).toMatchObject({ id, name: "Alex" });

    expect((await changePassword(post({ currentPassword: creds.password, newPassword: "neuespasswort" }))).status).toBe(200);
    expect(await getCurrentUser()).toMatchObject({ id });
    jar.set(COOKIE_NAME, other);
    expect(await getCurrentUser()).toBeNull();
  });

  it("end when the account is deleted", async () => {
    expect((await login(post({ ...creds, password: "neuespasswort" }))).status).toBe(200);
    await prisma.user.delete({ where: { id } });
    expect(await getCurrentUser()).toBeNull();
  });
});

describe("login limit", () => {
  it("also holds for parallel attempts", async () => {
    const res = await Promise.all(Array.from({ length: 15 }, () => login(post({ email: "x@example.com", password: "falsch" }, "2.2.2.2"))));
    expect(res.filter((r) => r.status === 401)).toHaveLength(10);
    expect(res.filter((r) => r.status === 429)).toHaveLength(5);
  });
});
