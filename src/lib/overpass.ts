import "server-only";

/** A döner-ish place found in OpenStreetMap. */
export interface FoundPlace {
  osmId: string; // "node/123" | "way/456"
  name: string;
  lat: number;
  lng: number;
  street?: string;
  houseNumber?: string;
  postcode?: string;
  city?: string;
  suburb?: string;
  website?: string;
  phone?: string;
  openingHours?: string;
  cuisine?: string;
  /** Clearly döner/kebab (vs. generic Turkish/oriental food). */
  isDoner: boolean;
}

// Public Overpass instances, tried in order (the main one is often busy).
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const DONER_NAME = /d[öo]ner|kebab|kebap|d[üu]r[üu]m|lahmacun/i;
const DONER_CUISINE = /kebab|doner|döner/i;

const cache = new Map<string, { at: number; data: FoundPlace[] }>();
const CACHE_MS = 15 * 60 * 1000;

/** Where to search: a circle around a point, or everything inside a city/district boundary. */
export type SearchScope =
  | { kind: "around"; lat: number; lng: number; radius: number }
  | { kind: "area"; areaId: number };

export function buildQuery(scope: SearchScope) {
  const filter =
    scope.kind === "around" ? `(around:${scope.radius},${scope.lat},${scope.lng})` : "(area.city)";
  const prelude = scope.kind === "area" ? `area(id:${scope.areaId})->.city;\n` : "";
  // Whole cities (Berlin, Hamburg …) need more time than a small radius.
  const timeout = scope.kind === "area" ? 90 : 25;
  return `[out:json][timeout:${timeout}];
${prelude}(
  nwr["amenity"~"^(fast_food|restaurant|cafe)$"]["cuisine"~"kebab|doner|döner|shawarma|turkish|falafel|lebanese|arab",i]${filter};
  nwr["amenity"~"^(fast_food|restaurant)$"]["name"~"d[öo]ner|kebab|kebap|d[üu]r[üu]m|lahmacun",i]${filter};
);
out center tags;`;
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function findDoenerPlaces(scope: SearchScope): Promise<FoundPlace[]> {
  const key =
    scope.kind === "around"
      ? `${scope.lat.toFixed(4)},${scope.lng.toFixed(4)},${scope.radius}`
      : `area:${scope.areaId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const body = new URLSearchParams({ data: buildQuery(scope) });
  let lastError = "";
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        body,
        headers: { "User-Agent": "doener-macht-schoener/0.3 (personal doener rating app)" },
        signal: AbortSignal.timeout(scope.kind === "area" ? 100_000 : 35_000),
        cache: "no-store",
      });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith("{")) {
        lastError = `${url}: HTTP ${res.status}`;
        continue;
      }
      const json = JSON.parse(text) as { elements: OverpassElement[] };
      const data = toPlaces(json.elements);
      cache.set(key, { at: Date.now(), data });
      return data;
    } catch (e) {
      lastError = `${url}: ${(e as Error).message}`;
    }
  }
  throw new Error(`OpenStreetMap-Suche gerade nicht erreichbar (${lastError})`);
}

function toPlaces(elements: OverpassElement[]): FoundPlace[] {
  const seen = new Set<string>();
  const out: FoundPlace[] = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const osmId = `${el.type}/${el.id}`;
    if (!t.name || lat == null || lng == null || seen.has(osmId)) continue;
    if (t.disused === "yes" || t["disused:amenity"] || t.shop === "vacant") continue;
    seen.add(osmId);
    out.push({
      osmId,
      name: t.name.trim(),
      lat,
      lng,
      street: t["addr:street"],
      houseNumber: t["addr:housenumber"],
      postcode: t["addr:postcode"],
      city: t["addr:city"],
      suburb: t["addr:suburb"],
      website: t.website ?? t["contact:website"],
      phone: t.phone ?? t["contact:phone"],
      openingHours: t.opening_hours,
      cuisine: t.cuisine,
      isDoner: DONER_CUISINE.test(t.cuisine ?? "") || DONER_NAME.test(t.name),
    });
  }
  return out;
}
