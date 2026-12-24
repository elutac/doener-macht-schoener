import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createSession, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validatePassword } from "@/lib/accountInput";
import { AttemptLimiter } from "@/lib/rateLimit";

// Someone at an unlocked device must not be able to guess the password here.
const attempts = new AttemptLimiter(10, 15 * 60 * 1000);

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const { currentPassword, newPassword } = (await req.json().catch(() => null)) ?? {};
  if (typeof currentPassword !== "string" || !currentPassword) {
    return NextResponse.json({ error: "Aktuelles Passwort erforderlich" }, { status: 400 });
  }
  const next = validatePassword(newPassword);
  if (!next.ok) return NextResponse.json({ error: next.error }, { status: 400 });

  if (attempts.take(user.id)) {
    return NextResponse.json({ error: "Zu viele Versuche. Bitte später erneut probieren." }, { status: 429 });
  }
  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record || !(await bcrypt.compare(currentPassword, record.passwordHash))) {
    return NextResponse.json({ error: "Aktuelles Passwort ist falsch" }, { status: 403 });
  }

  attempts.refund(user.id);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next.value, 10) },
  });
  // The change signs out all sessions; keep this one by issuing a new cookie.
  await createSession(user);
  return NextResponse.json({ ok: true });
}
