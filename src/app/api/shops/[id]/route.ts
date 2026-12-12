import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { resolvePlace } from "@/lib/places";
import { removeUploads } from "@/lib/uploads";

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
  if (!(await prisma.shop.findUnique({ where: { id } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Ratings and photos cascade in the DB; collect filenames inside the same
  // transaction so a photo uploaded meanwhile can't leave an orphaned file.
  const photos = await prisma.$transaction(async (tx) => {
    const ps = await tx.photo.findMany({ where: { shopId: id }, select: { filename: true } });
    await tx.shop.delete({ where: { id } });
    return ps;
  });
  await removeUploads(photos.map((p) => p.filename));
  return NextResponse.json({ ok: true });
}
