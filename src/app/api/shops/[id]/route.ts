import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { resolvePlace } from "@/lib/places";
import { UPLOAD_DIR } from "@/lib/uploads";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({
    where: { id },
    include: {
      ratings: { include: { user: { select: { name: true } }, photos: true } },
      photos: true,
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
  const body = await req.json().catch(() => ({}));
  const { name, address, lat, lng, notes } = body;

  if (!name?.trim() || !address?.trim() || typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json(
      { error: "Name, Adresse und Position erforderlich" },
      { status: 400 }
    );
  }

  let place;
  try {
    place = await resolvePlace({ ...body, lat, lng });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  const shop = await prisma.shop.update({
    where: { id },
    data: {
      name: String(name).trim(),
      address: String(address).trim(),
      lat,
      lng,
      notes: notes?.trim() ? String(notes).trim() : null,
      website: typeof body.website === "string" && body.website.trim() ? body.website.trim() : null,
      phone: typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null,
      openingHours: typeof body.openingHours === "string" && body.openingHours.trim() ? body.openingHours.trim() : null,
      ...place,
    },
  });
  return NextResponse.json({ shop });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const photos = await prisma.photo.findMany({ where: { shopId: id } });
  await prisma.shop.delete({ where: { id } });
  // Best effort: remove the image files too.
  await Promise.all(
    photos.map((p) => unlink(path.join(UPLOAD_DIR, p.filename)).catch(() => {}))
  );
  return NextResponse.json({ ok: true });
}
