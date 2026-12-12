import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createInvite } from "@/lib/invites";

/** Open (unused, unexpired) invites. Tokens are not recoverable, only metadata. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  const invites = await prisma.invite.findMany({
    where: { usedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, createdAt: true, expiresAt: true, createdBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ invites });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  const { id, token, expiresAt } = await createInvite(user.id);
  // Path only: behind the reverse proxy the server may not know its public origin,
  // so the browser prepends window.location.origin.
  return NextResponse.json({ invite: { id, expiresAt, path: `/invite/${token}` } }, { status: 201 });
}
