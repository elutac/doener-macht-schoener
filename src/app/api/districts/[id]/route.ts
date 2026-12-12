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
  const current = await prisma.district.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const slug = slugify(name);
  const clash = await prisma.district.findUnique({
    where: { cityId_slug: { cityId: current.cityId, slug } },
  });
  if (clash && clash.id !== id) {
    return NextResponse.json({ error: `${clash.name} gibt es schon` }, { status: 409 });
  }
  const district = await prisma.district.update({
    where: { id },
    data: { name: cleanName(name), slug },
  });
  return NextResponse.json({ district });
}

/** Deleting a district keeps its shops (they just lose the district). */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await prisma.district.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
