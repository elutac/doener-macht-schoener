import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { computeOverall, KINDS } from "@/lib/scoring";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const {
    shopId,
    kind,
    ambiente,
    freundlichkeit,
    lage,
    preisLeistung,
    geschmack,
    priceEuro,
    comment,
    visitedAt,
  } = body;

  if (typeof shopId !== "string" || !KINDS.includes(kind)) {
    return NextResponse.json(
      { error: "shopId und gültige Art (normal/veggie) erforderlich" },
      { status: 400 }
    );
  }

  const scores = { ambiente, freundlichkeit, lage, preisLeistung, geschmack };
  for (const [k, v] of Object.entries(scores)) {
    if (typeof v !== "number" || v < 0.5 || v > 5 || (v * 2) % 1 !== 0) {
      return NextResponse.json(
        { error: `Ungültige Bewertung für ${k}` },
        { status: 400 }
      );
    }
  }

  if (!(await prisma.shop.findUnique({ where: { id: shopId } }))) {
    return NextResponse.json({ error: "Laden nicht gefunden" }, { status: 404 });
  }
  if (priceEuro != null && (typeof priceEuro !== "number" || priceEuro < 0 || priceEuro > 100)) {
    return NextResponse.json({ error: "Ungültiger Preis" }, { status: 400 });
  }
  const visited = visitedAt ? new Date(visitedAt) : new Date();
  if (Number.isNaN(visited.getTime())) {
    return NextResponse.json({ error: "Ungültiges Datum" }, { status: 400 });
  }

  const overall = computeOverall(scores);

  const data = {
    shopId,
    userId: user.id,
    kind,
    ...scores,
    overall,
    priceEuro: typeof priceEuro === "number" ? priceEuro : null,
    comment: comment?.trim() ? String(comment).trim() : null,
    visitedAt: visited,
  };

  // One rating per (shop, user, kind) — re-rating updates in place.
  const rating = await prisma.rating.upsert({
    where: { shopId_userId_kind: { shopId, userId: user.id, kind } },
    update: data,
    create: data,
  });

  return NextResponse.json({ rating }, { status: 201 });
}
