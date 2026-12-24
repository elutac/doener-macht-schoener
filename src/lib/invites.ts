import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import type { NewAccount } from "./accountInput";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** 32 random bytes, URL-safe. Only its hash is ever stored. */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cheap shape check so junk URLs never hit the DB. */
export function looksLikeToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export async function createInvite(createdById: string, now = new Date()) {
  const token = generateInviteToken();
  const invite = await prisma.invite.create({
    data: {
      tokenHash: hashInviteToken(token),
      createdById,
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    },
    select: { id: true, expiresAt: true },
  });
  return { ...invite, token };
}

/** Returns the invite if it exists, is unused and not expired. */
export async function findOpenInvite(token: string, now = new Date()) {
  if (!looksLikeToken(token)) return null;
  const invite = await prisma.invite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    include: { createdBy: { select: { name: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt <= now) return null;
  return invite;
}

export class InviteError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/**
 * Atomically consumes the invite and creates the account. The conditional
 * update guarantees single use even under concurrent requests.
 */
export async function redeemInvite(token: string, account: NewAccount, now = new Date()) {
  // Checked before hashing: this endpoint is public and hashing is expensive.
  if (!(await findOpenInvite(token, now))) throw new InviteError("Einladung ungültig oder abgelaufen", 410);
  const tokenHash = hashInviteToken(token);
  const passwordHash = await bcrypt.hash(account.password, 10);

  try {
    return await prisma.$transaction(async (tx) => {
      const claimed = await tx.invite.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) throw new InviteError("Einladung ungültig oder abgelaufen", 410);

      const user = await createAccount(tx, account, passwordHash);
      await tx.invite.update({ where: { tokenHash }, data: { usedById: user.id } });
      return user;
    });
  } catch (e) {
    throw accountConflict(e);
  }
}

/** Creates the user row inside a transaction that has already validated the invite. */
export async function createAccount(tx: Prisma.TransactionClient, account: NewAccount, passwordHash: string) {
  // The unique index is case-sensitive; older accounts may have mixed-case emails.
  const taken = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE lower(email) = ${account.email.toLowerCase()} LIMIT 1`;
  if (taken.length) throw new InviteError("Diese E-Mail ist schon registriert", 409);

  const user = await tx.user.create({
    data: { name: account.name, email: account.email, passwordHash, role: "rater" },
  });
  return { id: user.id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin };
}

/** Turns a unique-index violation from createAccount into a readable error; passes anything else through. */
export function accountConflict(e: unknown): unknown {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== "P2002") return e;
  const target = String((e.meta as { target?: unknown } | undefined)?.target ?? "");
  return new InviteError(
    target.includes("name") ? "Dieser Name ist schon vergeben" : "Diese E-Mail ist schon registriert",
    409
  );
}
