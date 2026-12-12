import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { parseRatingFields } from "@/lib/ratingInput";
import { orderUpdateFromBody } from "@/lib/order";
import type { Kind } from "@/lib/scoring";
import { removeUploads } from "@/lib/uploads";

type Ctx = { params: Promise<{ id: string }> };

/** Edit your own rating (scores, price, comment, visit date, order). */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const rating = await prisma.rating.findUnique({ where: { id } });
  if (!rating) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (rating.userId !== user.id) {
    return NextResponse.json({ error: "Nur eigene Bewertungen bearbeiten" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const parsed = parseRatingFields(body, rating.consumption);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const order = orderUpdateFromBody(body, rating.kind as Kind);
  if (!order.ok) return NextResponse.json({ error: order.error }, { status: 400 });
  const updated = await prisma.rating.update({ where: { id }, data: { ...parsed.data, ...order.data } });
  return NextResponse.json({ rating: updated });
}

/** Delete your own rating together with the photos attached to it. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const rating = await prisma.rating.findUnique({ where: { id }, include: { photos: true } });
  if (!rating) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (rating.userId !== user.id) {
    return NextResponse.json({ error: "Nur eigene Bewertungen löschen" }, { status: 403 });
  }
  await prisma.$transaction([
    prisma.photo.deleteMany({ where: { ratingId: id } }),
    prisma.rating.delete({ where: { id } }),
  ]);
  await removeUploads(rating.photos.map((p) => p.filename));
  return NextResponse.json({ ok: true });
}
