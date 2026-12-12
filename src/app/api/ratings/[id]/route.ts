import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const rating = await prisma.rating.findUnique({ where: { id } });
  if (!rating) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (rating.userId !== user.id) {
    return NextResponse.json({ error: "Nur eigene Bewertungen löschen" }, { status: 403 });
  }
  await prisma.rating.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
