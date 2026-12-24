import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials, createSession } from "@/lib/auth";
import { AttemptLimiter } from "@/lib/rateLimit";

const WINDOW_MS = 15 * 60 * 1000;
const byIp = new AttemptLimiter(10, WINDOW_MS);
// Also per account, for guessing spread over many IPs. Higher, so that a
// stranger can't easily lock somebody out.
const byAccount = new AttemptLimiter(50, WINDOW_MS);

function clientIp(req: NextRequest) {
  // The last hop is the one appended by our own reverse proxy (not client-controlled).
  const fwd = req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return fwd?.[fwd.length - 1] || req.headers.get("x-real-ip") || "local";
}

export async function POST(req: NextRequest) {
  const { email, password } = (await req.json().catch(() => null)) ?? {};
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return NextResponse.json({ error: "E-Mail und Passwort erforderlich" }, { status: 400 });
  }

  const ip = clientIp(req);
  const account = email.trim().toLowerCase().slice(0, 254);
  const blockedMs = byIp.take(ip) || byAccount.take(account);
  if (blockedMs) {
    return NextResponse.json(
      { error: `Zu viele Versuche. Bitte in ${Math.ceil(blockedMs / 60000)} Min. erneut probieren.` },
      { status: 429 }
    );
  }

  const user = await verifyCredentials(email, password);
  if (!user) return NextResponse.json({ error: "Ungültige Anmeldedaten" }, { status: 401 });

  byIp.refund(ip);
  byAccount.refund(account);
  await createSession(user);
  return NextResponse.json({ user: { name: user.name } });
}
