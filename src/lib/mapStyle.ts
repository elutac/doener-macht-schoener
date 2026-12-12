import type { StyleSpecification } from "maplibre-gl";

/**
 * OpenFreeMap "dark" vector style (free, no API key), re-coloured to match the
 * app's warm dark palette. Fetched once per page load and cached.
 */
const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

const PAINT: Record<string, Record<string, unknown>> = {
  background: { "background-color": "#17140f" },
  water: { "fill-color": "#0f1b21" },
  waterway: { "line-color": "#13232b" },
  water_name: { "text-color": "#5d8191", "text-halo-color": "#0f1b21" },
  landuse_residential: { "fill-color": "#1b1812" },
  landcover_wood: { "fill-color": "#172016" },
  landuse_park: { "fill-color": "#18231a" },
  building: { "fill-color": "#231e17", "fill-outline-color": "#2d271e" },
  road_area_pier: { "fill-color": "#17140f" },
  road_pier: { "line-color": "#17140f" },
  highway_path: { "line-color": "#2a241b" },
  highway_minor: { "line-color": "#2c261d" },
  highway_major_casing: { "line-color": "#3a3124" },
  highway_major_inner: { "line-color": "#342c20" },
  highway_major_subtle: { "line-color": "#3a3124" },
  highway_motorway_casing: { "line-color": "#5a4428" },
  highway_motorway_inner: { "line-color": "#4a3a22" },
  highway_motorway_subtle: { "line-color": "#4a3a22" },
  railway: { "line-color": "#2e2922" },
  railway_transit: { "line-color": "#2e2922" },
  railway_minor: { "line-color": "#2e2922" },
  railway_dashline: { "line-color": "#17140f" },
  railway_transit_dashline: { "line-color": "#17140f" },
  railway_minor_dashline: { "line-color": "#17140f" },
  highway_name_other: { "text-color": "#8f8576", "text-halo-color": "#17140f" },
  highway_name_motorway: { "text-color": "#a3927a" },
  boundary_state: { "line-color": "#3a342a" },
  "boundary_country_z0-4": { "line-color": "#4a4236" },
  "boundary_country_z5-": { "line-color": "#4a4236" },
};
const PLACE_TEXT = { "text-color": "#cbbfa9", "text-halo-color": "rgba(17,15,12,0.9)" };

let cached: Promise<StyleSpecification | string> | null = null;

export function getMapStyle(): Promise<StyleSpecification | string> {
  cached ??= fetch(STYLE_URL)
    .then((r) => r.json() as Promise<StyleSpecification>)
    .then((style) => {
      for (const layer of style.layers) {
        const patch = layer.id.startsWith("place_") ? PLACE_TEXT : PAINT[layer.id];
        if (patch && "paint" in layer) layer.paint = { ...(layer.paint ?? {}), ...patch } as never;
        // German place names (fall back to the local name).
        if ((layer.id.startsWith("place_") || layer.id === "water_name") && layer.type === "symbol") {
          layer.layout = {
            ...(layer.layout ?? {}),
            "text-field": ["coalesce", ["get", "name:de"], ["get", "name"]],
          } as never;
        }
      }
      return style;
    })
    // Fall back to the untouched remote style if anything goes wrong.
    .catch(() => STYLE_URL);
  return cached;
}
