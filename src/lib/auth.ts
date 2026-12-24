import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { authSecret } from "./authSecret";

const COOKIE_NAME = "doener_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/**
 * Ties a session to the current password: once the password changes (or the
 * account is gone), every older session cookie stops working.
 */
function passwordStamp(passwordHash: string): string {
  return createHmac("sha256", authSecret()).update(passwordHash).digest("base64url");
}

/** Compared against when the email is unknown, so both cases take equally long. */
const DUMMY_HASH = bcrypt.hashSync("no such user", 10);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isAdmin: boolean;
}

/** Exact match first, then case-insensitive (older accounts may have mixed-case emails). */
export async function findUserByEmail(email: string) {
  const trimmed = email.trim();
  const exact = await prisma.user.findUnique({ where: { email: trimmed } });
  if (exact) return exact;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE lower(email) = ${trimmed.toLowerCase()} LIMIT 1`;
  return rows[0] ? prisma.user.findUnique({ where: { id: rows[0].id } }) : null;
}

export async function verifyCredentials(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const user = await findUserByEmail(email);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin };
}

export async function createSession(user: SessionUser): Promise<void> {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  const token = await new SignJWT({ id: user.id, stamp: passwordStamp(passwordHash) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(authSecret());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  let payload;
  try {
    ({ payload } = await jwtVerify(token, authSecret()));
  } catch {
    return null;
  }
  if (typeof payload.id !== "string") return null;
  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user || payload.stamp !== passwordStamp(user.passwordHash)) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin };
}

/** For pages that edit data: redirect guests to the login page. */
export async function requireUser(from: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?from=${encodeURIComponent(from)}`);
  return user;
}

/** For admin-only pages: guests go to the login page, other members to `fallback`. */
export async function requireAdminPage(from: string, fallback: string): Promise<SessionUser> {
  const user = await requireUser(from);
  if (!user.isAdmin) redirect(fallback);
  return user;
}

/** For admin-only API routes: the admin, or the 401/403 response to return. */
export async function requireAdmin(): Promise<
  { user: SessionUser; error?: undefined } | { user?: undefined; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) return { error: NextResponse.json({ error: "Bitte anmelden" }, { status: 401 }) };
  if (!user.isAdmin) return { error: NextResponse.json({ error: "Das dürfen nur Admins" }, { status: 403 }) };
  return { user };
}

export { COOKIE_NAME };
