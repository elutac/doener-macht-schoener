import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { setupTempDatabase } from "@/test/sqlite";

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const inv = await import("@/lib/invites");

const account = { name: "Kemal", email: "kemal@example.com", password: "supergeheim" };
let inviterId: string;

beforeAll(async () => {
  const u = await prisma.user.create({
    data: { name: "Elias", email: "elias@example.com", passwordHash: await bcrypt.hash("altpasswort", 4) },
  });
  inviterId = u.id;
});

beforeEach(async () => {
  await prisma.invite.deleteMany();
  await prisma.user.deleteMany({ where: { id: { not: inviterId } } });
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

describe("invite tokens", () => {
  it("are random, URL-safe and only stored as a hash", async () => {
    const { token, id } = await inv.createInvite(inviterId);
    expect(inv.looksLikeToken(token)).toBe(true);
    expect(token).not.toBe((await inv.createInvite(inviterId)).token);
    const row = await prisma.invite.findUniqueOrThrow({ where: { id } });
    expect(row.tokenHash).toBe(inv.hashInviteToken(token));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it("expire after 7 days", async () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const { token, expiresAt } = await inv.createInvite(inviterId, now);
    expect(expiresAt.getTime() - now.getTime()).toBe(inv.INVITE_TTL_MS);
    expect(await inv.findOpenInvite(token, new Date(expiresAt.getTime() - 1))).not.toBeNull();
    expect(await inv.findOpenInvite(token, expiresAt)).toBeNull();
    await expect(inv.redeemInvite(token, account, expiresAt)).rejects.toMatchObject({ status: 410 });
  });

  it("findOpenInvite rejects unknown and malformed tokens", async () => {
    expect(await inv.findOpenInvite("x".repeat(43))).toBeNull();
    expect(await inv.findOpenInvite("../../etc")).toBeNull();
  });
});

describe("redeemInvite", () => {
  it("creates the account and links it to the invite", async () => {
    const { token, id } = await inv.createInvite(inviterId);
    const user = await inv.redeemInvite(token, account);
    expect(user).toMatchObject({ name: "Kemal", email: "kemal@example.com" });
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare("supergeheim", row.passwordHash)).toBe(true);
    const invite = await prisma.invite.findUniqueOrThrow({ where: { id } });
    expect(invite.usedAt).not.toBeNull();
    expect(invite.usedById).toBe(user.id);
  });

  it("works only once, even when redeemed concurrently", async () => {
    const { token } = await inv.createInvite(inviterId);
    const results = await Promise.allSettled([
      inv.redeemInvite(token, account),
      inv.redeemInvite(token, { ...account, name: "Zweiter", email: "zwei@example.com" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.user.count()).toBe(2); // inviter + one new user
    await expect(inv.redeemInvite(token, { ...account, name: "Dritter", email: "drei@example.com" }))
      .rejects.toMatchObject({ status: 410 });
  });

  it("keeps the invite usable when the email is taken", async () => {
    const { token } = await inv.createInvite(inviterId);
    await prisma.user.update({ where: { id: inviterId }, data: { email: "Elias@Example.com" } });
    await expect(inv.redeemInvite(token, { ...account, email: "elias@example.com" }))
      .rejects.toMatchObject({ status: 409, message: expect.stringContaining("E-Mail") });
    await expect(inv.redeemInvite(token, { ...account, name: "Elias" }))
      .rejects.toMatchObject({ status: 409, message: expect.stringContaining("Name") });
    expect(await inv.findOpenInvite(token)).not.toBeNull();
    await expect(inv.redeemInvite(token, account)).resolves.toMatchObject({ name: "Kemal" });
  });
});
