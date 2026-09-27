import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const shops = await prisma.shop.findMany({
    orderBy: { createdAt: "desc" },
    include: { ratings: true, photos: true },
  });
  return NextResponse.json({ shops });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { name, address, city, lat, lng, notes } = body;

  if (!name || !address || typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json(
      { error: "Name, Adresse und Koordinaten erforderlich" },
      { status: 400 }
    );
  }

  const shop = await prisma.shop.create({
    data: {
      name: String(name),
      address: String(address),
      city: city ? String(city) : null,
      lat,
      lng,
      notes: notes ? String(notes) : null,
    },
  });

  return NextResponse.json({ shop }, { status: 201 });
}
