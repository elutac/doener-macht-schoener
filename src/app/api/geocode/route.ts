import { NextRequest, NextResponse } from "next/server";
import { geocode } from "@/lib/geocode";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 3) {
    return NextResponse.json({ results: [] });
  }
  try {
    const results = await geocode(q.trim());
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json(
      { error: "Geocoding fehlgeschlagen", results: [] },
      { status: 502 }
    );
  }
}
