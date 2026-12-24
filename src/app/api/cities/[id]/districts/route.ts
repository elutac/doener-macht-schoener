import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { cleanName, slugify } from "@/lib/slug";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { name } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !cleanName(name)) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  if (!(await prisma.city.findUnique({ where: { id, ...LIVE } }))) {
    return NextResponse.json({ error: "Stadt nicht gefunden" }, { status: 404 });
  }
  const slug = slugify(name);
  const exists = await prisma.district.findUnique({ where: { cityId_slug: { cityId: id, slug } } });
  if (exists) return NextResponse.json({ error: `${exists.name} gibt es schon` }, { status: 409 });
  const district = await prisma.district.create({
    data: { cityId: id, name: cleanName(name), slug },
  });
  return NextResponse.json({ district }, { status: 201 });
}
