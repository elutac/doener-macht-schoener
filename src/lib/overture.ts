import { readFile } from "fs/promises";
import path from "path";
import { distanceKm, type LatLng } from "@/lib/geo";

/** A döner place from Overture Maps (open data, see src/data/README.md). */
export interface OverturePlace extends LatLng {
  id: string;
  name: string;
  street?: string;
  houseNumber?: string;
  postcode?: string;
  city?: string;
  phone?: string;
  website?: string;
}

/** Stored in Shop.osmId for shops that OpenStreetMap doesn't know. */
export const OVERTURE_REF = "overture/";

/** Same shop only if this close: pins of the two sources are often some metres apart. */
const MATCH_KM = 0.08;

/** Read on demand and not kept: it is needed rarely and takes some memory. */
export async function loadOverture(): Promise<OverturePlace[]> {
  return JSON.parse(await readFile(path.join(process.cwd(), "src/data/overture-doener.json"), "utf8"));
}

const GENERIC =
  /\b(?:doner|kebab|kebabs|durum|lahmacun|haus|kebabhaus|donerhaus|imbiss|bistro|grill|pizza|pizzeria|pizzahaus|restaurant|und|and|cottbus|dresden|hamburg|berlin|leipzig)\b/g;

/** "Golt'z Kebab „Cottbus“" and "Goltz Kebap Haus" → "goltz". Empty when the name says nothing but döner. */
export function coreName(name: string, city?: string): string {
  const fold = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/ı/g, "i").replace(/keba[bp]/g, "kebab").replace(/['’´`]/g, "");
  let core = fold(name).replace(/[^a-z0-9]+/g, " ");
  if (city) core = core.replace(new RegExp(`\\b${fold(city).replace(/[^a-z0-9]+/g, " ").trim()}\\b`, "g"), " ");
  return core.replace(GENERIC, " ").replace(/\s+/g, "");
}

/** All entries that are clearly this shop: same distinctive name, a few steps away. */
export function matchOverture(shop: LatLng & { name: string }, places: OverturePlace[], city?: string): OverturePlace[] {
  const core = coreName(shop.name, city);
  if (core.length < 2) return [];
  return places
    .filter((p) => Math.abs(p.lat - shop.lat) < 0.001 && distanceKm(p, shop) < MATCH_KM && coreName(p.name, city) === core)
    .sort((a, b) => distanceKm(a, shop) - distanceKm(b, shop));
}

export interface Gap {
  field: "address" | "phone";
  value: string;
  /** Overture id of the entry it comes from. */
  source: string;
}

/**
 * What Overture can add to a shop: a house number if the address has none, a phone
 * number if there is none. Existing values are never replaced: the street has to be
 * the same, and if several entries disagree, nothing is added.
 */
export function findGaps(
  shop: LatLng & { name: string; address: string; phone: string | null },
  places: OverturePlace[],
  city?: string
): Gap[] {
  const matches = matchOverture(shop, places, city);
  const gaps: Gap[] = [];

  const [street, ...rest] = shop.address.split(",").map((s) => s.trim());
  if (rest.length > 0 && !/\d/.test(street)) {
    const found = onlyValue(
      matches.filter((m) => m.houseNumber && sameStreet(m.street, street)).map((m) => ({ value: m.houseNumber!, id: m.id }))
    );
    if (found) gaps.push({ field: "address", value: [`${street} ${found.value}`, ...rest].join(", "), source: found.id });
  }
  if (!shop.phone) {
    const found = onlyValue(matches.filter((m) => m.phone).map((m) => ({ value: m.phone!, id: m.id })));
    if (found) gaps.push({ field: "phone", value: found.value, source: found.id });
  }
  return gaps;
}

function sameStreet(a: string | undefined, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/ß/g, "ss").replace(/str(\.|\b)/g, "strasse").replace(/[^a-zäöü]/g, "");
  return !!a && norm(a) === norm(b);
}

function onlyValue(found: { value: string; id: string }[]): { value: string; id: string } | undefined {
  return new Set(found.map((f) => f.value.toLowerCase())).size === 1 ? found[0] : undefined;
}

/**
 * Entries that are in neither `known` list (shops of the app, OpenStreetMap results).
 * Strict on purpose: a missing suggestion is better than a shop listed twice.
 */
export function newPlaces(places: OverturePlace[], known: (LatLng & { name: string })[], city?: string): OverturePlace[] {
  const seen = known.map((k) => ({ lat: k.lat, lng: k.lng, core: coreName(k.name, city) }));
  const fresh: OverturePlace[] = [];
  for (const p of places) {
    const core = coreName(p.name, city);
    const duplicate = seen.some((k) => {
      if (Math.abs(k.lat - p.lat) > 0.003) return false;
      const km = distanceKm(k, p);
      return km < 0.04 || (km < 0.08 && (!core || !k.core)) || (km < 0.3 && !!core && core === k.core);
    });
    if (duplicate) continue;
    fresh.push(p);
    seen.push({ lat: p.lat, lng: p.lng, core });
  }
  return fresh;
}
