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

type PlaceSearchElement = HTMLElement & { places?: unknown[] };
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

/** Picture and name of the best match. The name stays visible so that a wrong match is noticed. */
export function createPlaceImage(place: ImagePlace, onDone: (found: boolean) => void): HTMLElement {
  const search = document.createElement("gmp-place-search") as PlaceSearchElement;

  const template = document.createElement("template");
  template.slot = "details-item";
  const media = document.createElement("gmp-place-media");
  media.setAttribute("lightbox-preferred", "");
  media.setAttribute("preferred-size", "LARGE");
  template.content.append(media, document.createElement("gmp-place-name"));

  const request = document.createElement("gmp-place-text-search-request") as TextSearchRequest;
  request.maxResultCount = 1;
  request.locationBias = { center: { lat: place.lat, lng: place.lng }, radius: SEARCH_RADIUS };
  request.textQuery = googleMapsSearchText(place);

  search.addEventListener("gmp-load", () => onDone((search.places?.length ?? 0) > 0));
  search.addEventListener("gmp-error", () => onDone(false));
  search.append(request, template);
  return search;
}
