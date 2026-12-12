import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { resolvePlace } from "@/lib/places";
import { getShopAggregates } from "@/lib/shops";

export async function GET() {
  return NextResponse.json({ shops: await getShopAggregates() });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

  const shop = await prisma.shop.create({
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

  return NextResponse.json({ shop }, { status: 201 });
}
