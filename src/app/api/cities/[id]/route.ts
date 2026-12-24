import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { cleanName, slugify } from "@/lib/slug";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { name } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !cleanName(name)) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  if (!(await prisma.city.findUnique({ where: { id, ...LIVE } }))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const slug = slugify(name);
  const clash = await prisma.city.findUnique({ where: { slug } });
  if (clash && clash.id !== id) {
    const error = clash.deletedAt
      ? `${clash.name} wurde gelöscht. Leg die Stadt neu an, um sie zurückzuholen.`
      : `${clash.name} gibt es schon`;
    return NextResponse.json({ error }, { status: 409 });
  }
  const city = await prisma.city.update({ where: { id }, data: { name: cleanName(name), slug } });
  return NextResponse.json({ city });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const shopCount = await prisma.shop.count({ where: { cityId: id, ...LIVE } });
  if (shopCount > 0) {
    return NextResponse.json(
      { error: `Die Stadt hat noch ${shopCount} Läden. Erst verschieben oder löschen.` },
      { status: 409 }
    );
  }
  // Soft delete: deleted shops may still point here, and adding the city again brings it back.
  const { count } = await prisma.city.updateMany({ where: { id, ...LIVE }, data: { deletedAt: new Date() } });
  if (count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
