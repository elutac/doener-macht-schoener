import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { removeUploads } from "@/lib/uploads";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Shop photos can be managed by anyone logged in (like shops themselves);
 * photos attached to a rating belong to that rating's author.
 */
async function loadEditable(id: string, user: SessionUser) {
  const photo = await prisma.photo.findUnique({ where: { id }, include: { rating: true } });
  if (!photo) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (photo.rating && photo.rating.userId !== user.id) {
    return {
      error: NextResponse.json(
        { error: "Dieses Foto gehört zu einer fremden Bewertung" },
        { status: 403 }
      ),
    };
  }
  return { photo };
}

/** Edit a photo's caption. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { error } = await loadEditable(id, user);
  if (error) return error;
  const { caption } = await req.json().catch(() => ({}));
  if (caption != null && typeof caption !== "string") {
    return NextResponse.json({ error: "Ungültige Bildunterschrift" }, { status: 400 });
  }
  const text = typeof caption === "string" ? caption.trim().slice(0, 200) : "";
  const photo = await prisma.photo.update({ where: { id }, data: { caption: text || null } });
  return NextResponse.json({ photo });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { photo, error } = await loadEditable(id, user);
  if (error) return error;
  await prisma.photo.delete({ where: { id } });
  await removeUploads([photo.filename]);
  return NextResponse.json({ ok: true });
}
