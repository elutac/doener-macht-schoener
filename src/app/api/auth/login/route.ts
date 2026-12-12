import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials, createSession } from "@/lib/auth";

// Simple in-memory brute-force brake: 10 failed attempts per IP per 15 minutes.
// (Single-container deployment, so process memory is enough.)
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;
const fails = new Map<string, { count: number; since: number }>();

function clientIp(req: NextRequest) {
  // The last hop is the one appended by our own reverse proxy (not client-controlled).
  const fwd = req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return fwd?.[fwd.length - 1] || req.headers.get("x-real-ip") || "local";
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const now = Date.now();
  const entry = fails.get(ip);
  if (entry && now - entry.since > WINDOW_MS) fails.delete(ip);
  const current = fails.get(ip);
  if (current && current.count >= MAX_FAILS) {
    const mins = Math.ceil((WINDOW_MS - (now - current.since)) / 60000);
    return NextResponse.json(
      { error: `Zu viele Versuche. Bitte in ${mins} Min. erneut probieren.` },
      { status: 429 }
    );
  }

  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) {
    return NextResponse.json({ error: "E-Mail und Passwort erforderlich" }, { status: 400 });
  }

  const user = await verifyCredentials(String(email), String(password));
  if (!user) {
    const e = fails.get(ip) ?? { count: 0, since: now };
    e.count++;
    fails.set(ip, e);
    return NextResponse.json({ error: "Ungültige Anmeldedaten" }, { status: 401 });
  }

  fails.delete(ip);
  await createSession(user);
  return NextResponse.json({ user: { name: user.name } });
}
