import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { findDoenerPlaces, type SearchScope } from "@/lib/overpass";
import { findCityArea } from "@/lib/geocode";
import { distanceKm } from "@/lib/geo";

// Overpass can be slow when busy.
export const maxDuration = 120;

/**
 * Search OpenStreetMap for döner places, either around a point (`lat`, `lng`, `radius`)
 * or inside a whole city / district (`city=Dresden`).
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const cityName = sp.get("city")?.trim().slice(0, 120);
  let scope: SearchScope;
  let lat: number;
  let lng: number;
  let area: { name: string; displayName: string; lat: number; lng: number } | null = null;

  if (cityName) {
    let found;
    try {
      found = await findCityArea(cityName);
    } catch {
      return NextResponse.json({ error: "Ortssuche gerade nicht erreichbar" }, { status: 502 });
    }
    if (!found) {
      return NextResponse.json({ error: `Keine Stadt „${cityName}“ gefunden.` }, { status: 404 });
    }
    scope = { kind: "area", areaId: found.areaId };
    ({ lat, lng } = found);
    area = { name: found.name, displayName: found.displayName, lat: found.lat, lng: found.lng };
  } else {
    lat = parseFloat(sp.get("lat") ?? "");
    lng = parseFloat(sp.get("lng") ?? "");
    const radius = Math.min(10000, Math.max(200, parseInt(sp.get("radius") ?? "1500", 10) || 1500));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Position fehlt" }, { status: 400 });
    }
    scope = { kind: "around", lat, lng, radius };
  }

  let places;
  try {
    places = await findDoenerPlaces(scope);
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
    .sort((a, b) =>
      area ? a.name.localeCompare(b.name, "de") : a.distance - b.distance
    );

  return NextResponse.json({ results, area });
}
