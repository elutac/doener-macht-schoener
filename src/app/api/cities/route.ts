import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { cleanName, slugify } from "@/lib/slug";
import { findOrCreateCity } from "@/lib/places";
import { validPosition } from "@/lib/shopInput";

export async function GET() {
  const cities = await prisma.city.findMany({
    where: LIVE,
    orderBy: { name: "asc" },
    include: { districts: { orderBy: { name: "asc" } } },
  });
  return NextResponse.json({ cities });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { name, lat, lng } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !cleanName(name)) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  const exists = await prisma.city.findUnique({ where: { slug: slugify(name) } });
  // A deleted city is brought back by findOrCreateCity below.
  if (exists && !exists.deletedAt) {
    return NextResponse.json({ error: `${exists.name} gibt es schon`, city: exists }, { status: 409 });
  }
  const city = await findOrCreateCity(name, {
    lat: validPosition(lat, 0) ? lat : null,
    lng: validPosition(0, lng) ? lng : null,
  });
  return NextResponse.json({ city }, { status: 201 });
}
