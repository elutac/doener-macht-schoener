export interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
  city?: string;
}

/**
 * Geocode a free-form address via the OpenStreetMap Nominatim API (no key).
 * Respects Nominatim usage policy by sending a descriptive User-Agent.
 */
export async function geocode(query: string): Promise<GeocodeResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "5");

  const res = await fetch(url, {
    headers: {
      "User-Agent": "doener-macht-schoener/0.1 (personal doener rating app)",
      "Accept-Language": "de,en",
    },
    // Cache identical lookups for a day to be polite to Nominatim.
    next: { revalidate: 60 * 60 * 24 },
  });

  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);

  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }>;

  return data.map((d) => ({
    displayName: d.display_name,
    lat: parseFloat(d.lat),
    lng: parseFloat(d.lon),
    city:
      d.address?.city ??
      d.address?.town ??
      d.address?.village ??
      d.address?.municipality,
  }));
}
