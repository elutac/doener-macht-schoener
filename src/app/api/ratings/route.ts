import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { KINDS } from "@/lib/scoring";
import { parseRatingFields } from "@/lib/ratingInput";
import { orderUpdateFromBody } from "@/lib/order";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { shopId, kind } = body;

  if (typeof shopId !== "string" || !KINDS.includes(kind)) {
    return NextResponse.json(
      { error: "shopId und gültige Art (normal/veggie) erforderlich" },
      { status: 400 }
    );
  }

  const parsed = parseRatingFields(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const order = orderUpdateFromBody(body, kind);
  if (!order.ok) return NextResponse.json({ error: order.error }, { status: 400 });

  if (!(await prisma.shop.findUnique({ where: { id: shopId, ...LIVE } }))) {
    return NextResponse.json({ error: "Laden nicht gefunden" }, { status: 404 });
  }

  const data = { shopId, userId: user.id, kind, ...parsed.data, ...order.data };

  // One live rating per (shop, user, kind) — re-rating updates in place, deleted ones stay as they are.
  const rating = await prisma.rating.upsert({
    where: { shopId_userId_kind_trashKey: { shopId, userId: user.id, kind, trashKey: "" } },
    update: data,
    create: data,
  });

  return NextResponse.json({ rating }, { status: 201 });
}
