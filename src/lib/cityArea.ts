/** Picks the city (or district) boundary from Nominatim search results so we can search inside it. */

export interface NominatimPlace {
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  category?: string;
  type?: string;
  addresstype?: string;
}

export interface CityArea {
  /** Overpass area id (relation id + 3 600 000 000). */
  areaId: number;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

// Address types that make sense as "all döner shops in …".
const AREA_TYPES = new Set([
  "city",
  "town",
  "village",
  "municipality",
  "borough",
  "suburb",
  "city_district",
  "quarter",
  "county",
]);

const OVERPASS_AREA_OFFSET = 3_600_000_000;

export function pickCityArea(items: NominatimPlace[]): CityArea | null {
  const candidates = items.filter(
    (d) =>
      d.osm_type === "relation" &&
      typeof d.osm_id === "number" &&
      (d.category === "boundary" || d.category === "place") &&
      AREA_TYPES.has(d.addresstype ?? d.type ?? "")
  );
  // Nominatim already orders by importance; prefer real administrative boundaries.
  const best = candidates.find((d) => d.category === "boundary") ?? candidates[0];
  if (!best) return null;
  return {
    areaId: OVERPASS_AREA_OFFSET + best.osm_id!,
    name: best.name || best.display_name.split(",")[0].trim(),
    displayName: best.display_name,
    lat: parseFloat(best.lat),
    lng: parseFloat(best.lon),
  };
}
