import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { restore, type TrashType } from "@/lib/trash";

const TYPES: TrashType[] = ["shop", "rating", "photo"];

/** Bring something back from the Papierkorb: `{ type: "shop" | "rating" | "photo", id }`. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { type, id } = (await req.json().catch(() => null)) ?? {};
  if (!TYPES.includes(type) || typeof id !== "string" || !id) {
    return NextResponse.json({ error: "Ungültiger Eintrag" }, { status: 400 });
  }
  const result = await restore(type, id, user);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
