import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { reverseGeocode } from "@/lib/geocode";
import { resolvePlace } from "@/lib/places";
import { validPosition } from "@/lib/shopInput";
import { restoreShop } from "@/lib/trash";

const str = (v: unknown, max = 300) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

/** Import one place found via OpenStreetMap as a shop. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });

  const p = await req.json().catch(() => ({}));
  const osmId = str(p.osmId, 40);
  const name = str(p.name, 120);
  if (!osmId || !/^(node|way|relation)\/\d+$/.test(osmId) || !name) {
    return NextResponse.json({ error: "Ungültiger Eintrag" }, { status: 400 });
  }
  if (!validPosition(p.lat, p.lng)) {
    return NextResponse.json({ error: "Position fehlt" }, { status: 400 });
  }

  const dup = await prisma.shop.findUnique({ where: { osmId } });
  if (dup?.deletedAt) {
    // Same place again: bring the deleted shop back with its ratings and photos.
    await restoreShop(dup.id);
    const shop = await prisma.shop.findUnique({ where: { id: dup.id }, include: { city: true, district: true } });
    return NextResponse.json({ shop, restored: true });
  }
  if (dup) return NextResponse.json({ error: "Schon vorhanden", shop: dup }, { status: 409 });

  // OSM often lacks city/district tags → ask Nominatim (rate-limited internally).
  let city = str(p.city, 80);
  let district = str(p.suburb, 80);
  let postcode = str(p.postcode, 12);
  const street = [str(p.street), str(p.houseNumber)].filter(Boolean).join(" ");
  let address = "";
  if (!city || !district || !street || !postcode) {
    const rev = await reverseGeocode(p.lat, p.lng).catch(() => null);
    if (rev) {
      city ??= rev.city;
      district ??= rev.district;
      postcode ??= rev.postcode;
      if (!street) address = rev.shortAddress;
    }
  }
  if (!address) address = [street, [postcode, city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  if (!city) city = "Unbekannt";

  const place = await resolvePlace({ cityName: city, districtName: district ?? "", lat: p.lat, lng: p.lng });
  const shop = await prisma.shop.create({
    data: {
      name,
      address: address || `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`,
      lat: p.lat,
      lng: p.lng,
      osmId,
      website: str(p.website),
      phone: str(p.phone, 60),
      openingHours: str(p.openingHours),
      ...place,
    },
    include: { city: true, district: true },
  });
  return NextResponse.json({ shop }, { status: 201 });
}
