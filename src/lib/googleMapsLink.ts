/**
 * Reads what a pasted Google Maps link says about a place. This only parses the
 * URL itself (no API key, no scraping), so it knows name, position and sometimes
 * the address. Phone, website and opening hours are not part of the link.
 */
export interface MapsLinkPlace {
  name?: string;
  address?: string;
  lat?: number;
  lng?: number;
  /** The position is only the centre of the map view, not the place's own pin. */
  approximate?: boolean;
}

const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);
const GOOGLE_HOST = /^(?:(?:www|maps)\.)?google\.(?:com|de|at|ch|li|lu|nl|be|fr|it|es|pt|pl|cz|dk|se|co\.uk|com\.tr)$/;

/** Share texts often look like "Imren Grill https://maps.app.goo.gl/…", so pick the Maps link out of any text. */
export function findMapsUrl(text: string): URL | null {
  for (const [match] of text.matchAll(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\/[^\s<>"]*/gi)) {
    const candidate = match.replace(/[.,;:!?)]+$/, "");
    const url = toMapsUrl(/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
    if (url) return url;
  }
  return null;
}

/** The URL (always https) if it really points at Google Maps, otherwise null. */
export function toMapsUrl(raw: string, base?: URL): URL | null {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return null;
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  // Visitors from the EU may be sent to the consent page first; the real target is in "continue".
  if (url.hostname === "consent.google.com") {
    const next = url.searchParams.get("continue");
    return next && !next.includes("consent.google.com") ? toMapsUrl(next) : null;
  }
  if (isShortLink(url)) return url.hostname !== "goo.gl" || url.pathname.startsWith("/maps/") ? url : null;
  if (!GOOGLE_HOST.test(url.hostname)) return null;
  return url.hostname.startsWith("maps.") || /^\/maps(\/|$)/.test(url.pathname) ? url : null;
}

export function isShortLink(url: URL): boolean {
  return SHORT_HOSTS.has(url.hostname);
}

export function parseMapsUrl(url: URL): MapsLinkPlace {
  const path = url.pathname.match(/\/maps\/(?:place|search)\/([^/@][^/]*)/)?.[1];
  const query = url.searchParams.get("q") ?? url.searchParams.get("query");
  const label = path ? decode(path) : (query ?? "").trim();
  const place: MapsLinkPlace = parsePoint(label) ? {} : splitLabel(label);

  // !3d…!4d… is the pin itself; @lat,lng is just where the map happened to be.
  const pin = [...url.pathname.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].at(-1);
  const exact = (pin && toPoint(pin[1], pin[2])) ?? parsePoint(label);
  if (exact) return { ...place, ...exact };

  const view = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  const centre = (view && toPoint(view[1], view[2])) ?? parsePoint(url.searchParams.get("ll") ?? "");
  return centre ? { ...place, ...centre, approximate: true } : place;
}

function decode(segment: string): string {
  const spaced = segment.replace(/\+/g, " ");
  try {
    return decodeURIComponent(spaced).trim();
  } catch {
    return spaced.trim();
  }
}

function toPoint(lat: string, lng: string): { lat: number; lng: number } | null {
  const p = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 ? p : null;
}

function parsePoint(text: string): { lat: number; lng: number } | null {
  const m = text.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
  return m && toPoint(m[1], m[2]);
}

/** "Imren Grill, Boppstraße 10, 10967 Berlin, Deutschland" → name + address. */
function splitLabel(label: string): MapsLinkPlace {
  // Dropped pins are labelled 52°29'33.0"N 13°23'16.0"E.
  if (!label || /\d°/.test(label)) return {};
  const parts = label.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && /^(deutschland|germany)$/i.test(parts.at(-1)!)) parts.pop();
  // Everything from the street on is the address: the part before the postcode, or the postcode itself.
  const postcode = parts.findIndex((p, i) => i > 0 && /^(?:[A-Z]{1,2}-)?\d{4,5}\s+\D/.test(p));
  if (postcode < 0) return { name: parts.join(", ") };
  const hasStreet = postcode > 1 || /\d/.test(parts[0]);
  const start = hasStreet ? postcode - 1 : postcode;
  return {
    name: parts.slice(0, start).join(", ") || undefined,
    address: parts.slice(start).join(", "),
  };
}
