import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { reverseGeocode } from "@/lib/geocode";

export async function GET(req: NextRequest) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  const lat = parseFloat(req.nextUrl.searchParams.get("lat") ?? "");
  const lng = parseFloat(req.nextUrl.searchParams.get("lng") ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat/lng erforderlich" }, { status: 400 });
  }
  try {
    return NextResponse.json({ result: await reverseGeocode(lat, lng) });
  } catch {
    return NextResponse.json({ error: "Geocoding fehlgeschlagen", result: null }, { status: 502 });
  }
}
