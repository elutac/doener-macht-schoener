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
  geojson?: Boundary;
}

/** GeoJSON outline, points as [lng, lat]. */
export type Boundary =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

export interface CityArea {
  /** Overpass area id (relation id + 3 600 000 000). */
  areaId: number;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  boundary?: Boundary;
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
    ...(best.geojson?.type === "Polygon" || best.geojson?.type === "MultiPolygon" ? { boundary: best.geojson } : {}),
  };
}

/** Is the point inside the outline? Holes count as outside. */
export function insideBoundary(boundary: Boundary, lat: number, lng: number): boolean {
  const polygons = boundary.type === "Polygon" ? [boundary.coordinates] : boundary.coordinates;
  // Even-odd rule over all rings of a polygon, so holes cancel out.
  return polygons.some((rings) => {
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  });
}
