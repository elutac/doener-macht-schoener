import { googleMapsSearchText } from "@/lib/googleMaps";

/**
 * Google's own picture of a shop, shown with the Places UI Kit (a ready-made web
 * component). Why not the Places API: customers in the EEA may not show its
 * content on a page with a map, and no photo from Google may ever be stored or
 * served by us. The UI Kit is the variant that is allowed next to our map.
 * https://developers.google.com/maps/comms/eea/places
 */

/** Shops have no Google place ID, so Google searches this close to the pin (metres). */
const SEARCH_RADIUS = 200;

export interface ImagePlace {
  name: string;
  address?: string | null;
  lat: number;
  lng: number;
}

type PlaceSearchElement = HTMLElement & { places?: { id: string }[] };
type TextSearchRequest = HTMLElement & {
  textQuery: string;
  maxResultCount: number;
  locationBias: { center: { lat: number; lng: number }; radius: number };
};

let loading: Promise<void> | null = null;

/** Loads the Maps script once per visit, and only when a picture is really wanted. */
export function loadGooglePlaces(key: string): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const w = window as unknown as Record<string, unknown>;
    w.__googlePlacesReady = () => {
      const { google } = window as unknown as { google: { maps: { importLibrary(name: string): Promise<unknown> } } };
      google.maps.importLibrary("places").then(() => resolve(), reject);
    };
    const script = document.createElement("script");
    const params = new URLSearchParams({
      key, v: "weekly", loading: "async", language: "de", region: "DE", callback: "__googlePlacesReady",
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      reject(new Error("Google Maps script failed to load"));
    };
    document.head.append(script);
  }).catch((e) => {
    loading = null; // e.g. offline: the next attempt may work
    throw e;
  });
  return loading;
}

/**
 * Fills `host` with Google's card for the best match: large picture, name, link
 * and attribution. The name stays visible so that a wrong match is noticed.
 *
 * Two steps, because the search element only offers thumbnails: it finds the
 * place, then the details element replaces it. Counts as two of Google's queries.
 */
export function showPlaceImage(host: HTMLElement, place: ImagePlace, onDone: (found: boolean) => void): void {
  const search = document.createElement("gmp-place-search") as PlaceSearchElement;
  search.style.colorScheme = "dark";
  const template = document.createElement("template");
  template.slot = "details-item";
  template.content.append(document.createElement("gmp-place-name"));

  const request = document.createElement("gmp-place-text-search-request") as TextSearchRequest;
  request.maxResultCount = 1;
  request.locationBias = { center: { lat: place.lat, lng: place.lng }, radius: SEARCH_RADIUS };
  request.textQuery = googleMapsSearchText(place);

  search.addEventListener("gmp-load", () => {
    if (!search.isConnected) return; // the visitor has moved on
    const id = search.places?.[0]?.id;
    if (id) host.replaceChildren(placeCard(id, onDone));
    else onDone(false);
  });
  search.addEventListener("gmp-error", () => onDone(false));
  search.append(request, template);
  host.replaceChildren(search);
}

function placeCard(placeId: string, onDone: (found: boolean) => void): HTMLElement {
  const card = document.createElement("gmp-place-details-compact");
  card.setAttribute("orientation", "vertical");
  card.style.colorScheme = "dark"; // otherwise it follows the device, not the app
  card.style.setProperty("--gmp-mat-color-surface", "#1a1713");
  card.style.border = "none";
  card.style.borderRadius = "0"; // the page rounds the corners
  card.style.width = "100%";
  card.style.maxWidth = "none";

  const request = document.createElement("gmp-place-details-place-request");
  request.setAttribute("place", placeId);
  const media = document.createElement("gmp-place-media");
  media.setAttribute("lightbox-preferred", "");

  card.addEventListener("gmp-load", () => onDone(true));
  card.addEventListener("gmp-error", () => onDone(false));
  card.append(request, media, document.createElement("gmp-place-name"));
  return card;
}
