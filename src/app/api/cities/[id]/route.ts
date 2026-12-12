import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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
  const slug = slugify(name);
  const clash = await prisma.city.findUnique({ where: { slug } });
  if (clash && clash.id !== id) {
    return NextResponse.json({ error: `${clash.name} gibt es schon` }, { status: 409 });
  }
  const city = await prisma.city.update({ where: { id }, data: { name: cleanName(name), slug } });
  return NextResponse.json({ city });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const shopCount = await prisma.shop.count({ where: { cityId: id } });
  if (shopCount > 0) {
    return NextResponse.json(
      { error: `Die Stadt hat noch ${shopCount} Läden. Erst verschieben oder löschen.` },
      { status: 409 }
    );
  }
  await prisma.city.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
