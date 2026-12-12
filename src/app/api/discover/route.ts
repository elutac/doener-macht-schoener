import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { findDoenerPlaces } from "@/lib/overpass";
import { distanceKm } from "@/lib/geo";

// Overpass can be slow when busy.
export const maxDuration = 120;

/** Search OpenStreetMap for döner places around a point. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const lat = parseFloat(sp.get("lat") ?? "");
  const lng = parseFloat(sp.get("lng") ?? "");
  const radius = Math.min(10000, Math.max(200, parseInt(sp.get("radius") ?? "1500", 10) || 1500));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Position fehlt" }, { status: 400 });
  }

  let places;
  try {
    places = await findDoenerPlaces(lat, lng, radius);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }

  // Mark places that are already in the app (same OSM id, or same-ish name within ~80 m).
  const shops = await prisma.shop.findMany({ select: { id: true, name: true, lat: true, lng: true, osmId: true } });
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
  const results = places
    .map((p) => {
      const existing =
        shops.find((s) => s.osmId === p.osmId) ??
        shops.find(
          (s) =>
            distanceKm(s, p) < 0.08 &&
            (norm(s.name).includes(norm(p.name)) || norm(p.name).includes(norm(s.name)))
        );
      return { ...p, distance: distanceKm({ lat, lng }, p), existingShopId: existing?.id ?? null };
    })
    .sort((a, b) => a.distance - b.distance);

  return NextResponse.json({ results });
}
