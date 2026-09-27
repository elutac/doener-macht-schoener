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

  if (!shopId || !KINDS.includes(kind)) {
    return NextResponse.json(
      { error: "shopId und gültige Art (normal/veggie) erforderlich" },
      { status: 400 }
    );
  }

  const scores = { ambiente, freundlichkeit, lage, preisLeistung, geschmack };
  for (const [k, v] of Object.entries(scores)) {
    if (typeof v !== "number" || v < 0.5 || v > 5) {
      return NextResponse.json(
        { error: `Ungültige Bewertung für ${k}` },
        { status: 400 }
      );
    }
  }

  const overall = computeOverall(scores);

  const data = {
    shopId,
    userId: user.id,
    kind,
    ...scores,
    overall,
    priceEuro: typeof priceEuro === "number" ? priceEuro : null,
    comment: comment ? String(comment) : null,
    visitedAt: visitedAt ? new Date(visitedAt) : new Date(),
  };

  // One rating per (shop, user, kind) — re-rating updates in place.
  const rating = await prisma.rating.upsert({
    where: { shopId_userId_kind: { shopId, userId: user.id, kind } },
    update: data,
    create: data,
  });

  return NextResponse.json({ rating }, { status: 201 });
}
