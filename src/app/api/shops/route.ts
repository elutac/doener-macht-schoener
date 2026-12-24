import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { resolvePlace } from "@/lib/places";
import { parseShopFields } from "@/lib/shopInput";
import { getShopAggregates } from "@/lib/shops";

export async function GET() {
  return NextResponse.json({ shops: await getShopAggregates() });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = parseShopFields(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  let place;
  try {
    place = await resolvePlace({ ...body, lat: parsed.data.lat, lng: parsed.data.lng });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  const shop = await prisma.shop.create({
    data: { ...parsed.data, ...place },
  });

  return NextResponse.json({ shop }, { status: 201 });
}
