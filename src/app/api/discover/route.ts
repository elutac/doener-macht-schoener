import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { findDoenerPlaces } from "@/lib/overpass";
import { findCityArea } from "@/lib/geocode";
import { distanceKm } from "@/lib/geo";

// Overpass can be slow when busy or for big cities.
export const maxDuration = 120;

/** Search OpenStreetMap for all döner places inside a city or district (`city=Dresden`). */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const cityName = req.nextUrl.searchParams.get("city")?.trim().slice(0, 120);
  if (!cityName) return NextResponse.json({ error: "Stadt fehlt" }, { status: 400 });

  let area;
  try {
    area = await findCityArea(cityName);
  } catch {
    return NextResponse.json({ error: "Ortssuche gerade nicht erreichbar" }, { status: 502 });
  }
  if (!area) {
    return NextResponse.json({ error: `Keine Stadt „${cityName}“ gefunden.` }, { status: 404 });
  }

  let places;
  try {
    places = await findDoenerPlaces(area.areaId);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }

  // Mark places that are already in the app (same OSM id, or same-ish name within ~80 m).
  const shops = await prisma.shop.findMany({ where: LIVE, select: { id: true, name: true, lat: true, lng: true, osmId: true } });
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
      return { ...p, existingShopId: existing?.id ?? null };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "de"));

  return NextResponse.json({
    results,
    area: { name: area.name, displayName: area.displayName, lat: area.lat, lng: area.lng },
  });
}
