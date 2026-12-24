import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { geocode } from "@/lib/geocode";

export async function GET(req: NextRequest) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 3) {
    return NextResponse.json({ results: [] });
  }
  try {
    const results = await geocode(q.trim().slice(0, 300));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Geocoding fehlgeschlagen", results: [] },
      { status: 502 }
    );
  }
}
