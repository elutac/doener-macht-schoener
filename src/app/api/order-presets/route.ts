import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { KINDS, type Kind } from "@/lib/scoring";
import { orderToColumns, parseOrder } from "@/lib/order";

/** Validates { kind, shopId } shared by PUT and DELETE. */
async function target(body: Record<string, unknown>) {
  const { kind, shopId = null } = body;
  if (!KINDS.includes(kind as Kind)) return { error: "Gültige Art (normal/veggie) erforderlich" } as const;
  if (shopId !== null && typeof shopId !== "string") return { error: "Ungültiger Laden" } as const;
  if (shopId && !(await prisma.shop.findUnique({ where: { id: shopId, ...LIVE } }))) {
    return { error: "Laden nicht gefunden", status: 404 } as const;
  }
  return { kind: kind as Kind, shopId: shopId as string | null } as const;
}

/**
 * Save the current user's Standardbestellung for a kind, either for all shops
 * (shopId null) or as an override for one shop. An empty order removes it.
 */
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const t = await target(body ?? {});
  if ("error" in t) return NextResponse.json({ error: t.error }, { status: t.status ?? 400 });
  const parsed = parseOrder(body.order, t.kind);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  // SQLite treats NULL shopIds as distinct in the unique index, so find + write
  // instead of upsert to keep exactly one general preset per kind.
  const where = { userId: user.id, shopId: t.shopId, kind: t.kind };
  const preset = await prisma.$transaction(async (tx) => {
    const existing = await tx.orderPreset.findFirst({ where });
    if (!parsed.order) {
      if (existing) await tx.orderPreset.delete({ where: { id: existing.id } });
      return null;
    }
    const data = orderToColumns(parsed.order);
    return existing
      ? tx.orderPreset.update({ where: { id: existing.id }, data })
      : tx.orderPreset.create({ data: { ...where, ...data } });
  });
  return NextResponse.json({ preset });
}

/** Remove a Standardbestellung (general or shop override). */
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const t = await target(body ?? {});
  if ("error" in t) return NextResponse.json({ error: t.error }, { status: t.status ?? 400 });
  await prisma.orderPreset.deleteMany({ where: { userId: user.id, shopId: t.shopId, kind: t.kind } });
  return NextResponse.json({ ok: true });
}
