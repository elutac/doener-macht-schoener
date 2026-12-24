import "server-only";
import { findPlaceDetails, geocode, reverseGeocode, type GeocodeResult, type PlaceDetails } from "./geocode";
import { findMapsUrl, isShortLink, parseMapsUrl, toMapsUrl } from "./googleMapsLink";

export interface ShopFromLink extends PlaceDetails {
  name?: string;
  address?: string;
  lat?: number;
  lng?: number;
  approximate?: boolean;
  cityName?: string;
  districtName?: string;
}

export class LinkError extends Error {}

const MAX_REDIRECTS = 4;

/**
 * Follows a short link by hand. Only Google's short-link hosts are ever requested,
 * and each redirect target must be Google Maps again, so a pasted link can't make
 * the server call anything else.
 */
export async function expandMapsUrl(start: URL): Promise<URL> {
  let url = start;
  for (let i = 0; isShortLink(url); i++) {
    if (i === MAX_REDIRECTS) throw new LinkError("Der Link leitet zu oft weiter.");
    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
    } catch {
      throw new LinkError("Google Maps ist gerade nicht erreichbar. Versuch es gleich nochmal.");
    }
    await res.body?.cancel();
    const location = res.headers.get("location");
    const next = location ? toMapsUrl(location, url) : null;
    if (!next) throw new LinkError("Der Link führt zu keinem Laden auf Google Maps.");
    url = next;
  }
  return url;
}

export async function shopFromLink(text: string): Promise<ShopFromLink> {
  const found = findMapsUrl(text);
  if (!found) throw new LinkError("Das ist kein Google-Maps-Link.");
  const link = parseMapsUrl(await expandMapsUrl(found));
  if (!link.name && !link.address && link.lat === undefined) {
    throw new LinkError("In dem Link steckt kein Laden. Öffne den Laden in Google Maps und nutze dort „Teilen“.");
  }

  // The rest comes from OpenStreetMap. If it is down, the link's own data is still useful.
  let { lat, lng, approximate } = link;
  let area: GeocodeResult | null = null;
  if (link.address && (lat === undefined || approximate)) {
    area = (await geocode(link.address).catch(() => []))[0] ?? null;
    if (area) ({ lat, lng, approximate } = { lat: area.lat, lng: area.lng, approximate: undefined });
  }
  if (!area && lat !== undefined && lng !== undefined) area = await reverseGeocode(lat, lng).catch(() => null);

  const details =
    link.name && lat !== undefined && lng !== undefined
      ? await findPlaceDetails(link.name, lat, lng).catch(() => null)
      : null;

  return {
    ...details,
    name: link.name,
    address: link.address ?? area?.shortAddress,
    lat,
    lng,
    approximate,
    cityName: area?.city,
    districtName: area?.district,
  };
}
