import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validatePassword } from "@/lib/accountInput";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const { currentPassword, newPassword } = await req.json().catch(() => ({}));
  if (typeof currentPassword !== "string" || !currentPassword) {
    return NextResponse.json({ error: "Aktuelles Passwort erforderlich" }, { status: 400 });
  }
  const next = validatePassword(newPassword);
  if (!next.ok) return NextResponse.json({ error: next.error }, { status: 400 });

  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record || !(await bcrypt.compare(currentPassword, record.passwordHash))) {
    return NextResponse.json({ error: "Aktuelles Passwort ist falsch" }, { status: 403 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next.value, 10) },
  });
  return NextResponse.json({ ok: true });
}
