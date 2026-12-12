import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { detectDistrictBorough, setDistrictBorough } from "@/lib/places";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Set a district's Stadtbezirk.
 * `{ name: "Neustadt" }` sets it by hand (empty string removes it),
 * `{ detect: true }` looks it up via OpenStreetMap from one of the district's shops.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!(await prisma.district.findUnique({ where: { id } }))) {
    return NextResponse.json({ error: "Stadtteil nicht gefunden" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));

  if (body.detect === true) {
    return NextResponse.json({ borough: await detectDistrictBorough(id) });
  }
  if (typeof body.name !== "string" || body.name.length > 80) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  const district = await setDistrictBorough(id, body.name);
  return NextResponse.json({ borough: district?.borough?.name ?? null });
}
