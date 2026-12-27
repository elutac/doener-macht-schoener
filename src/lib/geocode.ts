import { pickCityArea, type CityArea, type NominatimPlace } from "./cityArea";

export interface GeocodeResult {
  displayName: string;
  /** Short "Street 12" form for display. */
  shortAddress: string;
  lat: number;
  lng: number;
  city?: string;
  district?: string;
  /** Stadtbezirk, the level above the district (e.g. "Neustadt" in Dresden). */
  borough?: string;
  postcode?: string;
}

const HEADERS = {
  "User-Agent": "doener-macht-schoener/0.2 (personal doener rating app)",
  "Accept-Language": "de,en",
};

// Nominatim usage policy: max. 1 request per second → serialise our calls.
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function nominatimFetch(url: URL): Promise<Response> {
  const run = async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fetch(url, { headers: HEADERS, next: { revalidate: 60 * 60 * 24 } });
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}

interface NominatimItem {
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
}

export function toResult(d: NominatimItem): GeocodeResult {
  const a = d.address ?? {};
  const street = [a.road ?? a.pedestrian ?? a.square, a.house_number].filter(Boolean).join(" ");
  const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
  // Nominatim names districts differently per country / city size.
  const district = a.suburb ?? a.city_district ?? a.borough ?? a.quarter ?? a.neighbourhood;
  const borough = a.city_district ?? a.borough;
  return {
    displayName: d.display_name,
    shortAddress: [street, a.postcode && city ? `${a.postcode} ${city}` : city]
      .filter(Boolean)
      .join(", ") || d.display_name,
    lat: parseFloat(d.lat),
    lng: parseFloat(d.lon),
    city,
    district: district && district !== city ? district : undefined,
    borough: borough && borough !== city && borough !== district ? borough : undefined,
    postcode: a.postcode,
  };
}

/** Forward geocoding via OpenStreetMap Nominatim (no key needed). */
export async function geocode(query: string): Promise<GeocodeResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "6");
  const res = await nominatimFetch(url);
  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
  return ((await res.json()) as NominatimItem[]).map(toResult);
}

/** Reverse geocoding: coordinates → address, city, district. */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "18");
  const res = await nominatimFetch(url);
  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
  const data = (await res.json()) as NominatimItem & { error?: string };
  if (data.error) return null;
  return { ...toResult(data), lat, lng };
}

/** Finds the boundary of a city or district by name (e.g. "Dresden" or "Neustadt, Dresden"). */
export async function findCityArea(name: string): Promise<CityArea | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", name);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "10");
  url.searchParams.set("polygon_geojson", "1");
  url.searchParams.set("polygon_threshold", "0.0005"); // about 50 m, keeps the answer small
  const res = await nominatimFetch(url);
  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
  return pickCityArea((await res.json()) as NominatimPlace[]);
}

export interface PlaceDetails {
  website?: string;
  phone?: string;
  openingHours?: string;
}

/** Contact details of a named shop within about 150 m, if OpenStreetMap knows it. */
export async function findPlaceDetails(name: string, lat: number, lng: number): Promise<PlaceDetails | null> {
  const dLat = 0.00135;
  const dLng = dLat / Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", name);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("extratags", "1");
  url.searchParams.set("viewbox", [lng - dLng, lat + dLat, lng + dLng, lat - dLat].map((n) => n.toFixed(6)).join(","));
  url.searchParams.set("bounded", "1");
  url.searchParams.set("limit", "5");
  const res = await nominatimFetch(url);
  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
  const items = (await res.json()) as Array<{ category?: string; extratags?: Record<string, string> | null }>;
  const t = items.find((i) => i.category === "amenity" || i.category === "shop")?.extratags;
  if (!t) return null;
  return {
    website: t.website ?? t["contact:website"],
    phone: t.phone ?? t["contact:phone"],
    openingHours: t.opening_hours,
  };
}
