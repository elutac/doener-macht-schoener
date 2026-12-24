import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE, LIVE_PHOTO } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { resolvePlace } from "@/lib/places";
import { parseShopFields } from "@/lib/shopInput";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({
    where: { id, ...LIVE },
    include: {
      ratings: { where: LIVE, include: { user: { select: { name: true } }, photos: { where: LIVE } } },
      photos: { where: LIVE_PHOTO },
      city: true,
      district: true,
    },
  });
  if (!shop) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ shop });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await prisma.shop.findUnique({ where: { id, ...LIVE } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  const parsed = parseShopFields(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  let place;
  try {
    place = await resolvePlace({ ...body, lat: parsed.data.lat, lng: parsed.data.lng });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  const shop = await prisma.shop.update({
    where: { id },
    data: { ...parsed.data, ...place },
  });
  return NextResponse.json({ shop });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  // Soft delete: ratings, photos and image files stay and come back when the shop is restored.
  const { count } = await prisma.shop.updateMany({ where: { id, ...LIVE }, data: { deletedAt: new Date() } });
  if (count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
