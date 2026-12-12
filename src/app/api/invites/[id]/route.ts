import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** Revoke an invite that has not been used yet. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  const { id } = await params;
  const { count } = await prisma.invite.deleteMany({ where: { id, usedAt: null } });
  if (count === 0) return NextResponse.json({ error: "Einladung nicht gefunden" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
