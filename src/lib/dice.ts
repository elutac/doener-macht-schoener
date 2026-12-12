/** Pure helpers for the "Wohin heute?" dice: filtering by area or radius, and weighted picking. */
import { distanceKm, type LatLng } from "@/lib/geo";

export interface DiceOption {
  id: string;
  name: string;
  address: string;
  place: string;
  score: number | null;
  lat: number;
  lng: number;
  citySlug: string;
  cityName: string;
  boroughSlug: string | null;
  boroughName: string | null;
  districtSlug: string | null;
  districtName: string | null;
}

export interface Choice {
  slug: string;
  name: string;
  /** Number of shops in it. */
  count: number;
}

/** Filter by place. Every level is a slug, or "" for "all". Lower levels only count when the level above is set. */
export interface AreaFilter {
  mode: "area";
  city: string;
  borough: string;
  district: string;
}

/** Filter by distance from a position. */
export interface NearFilter {
  mode: "near";
  center: LatLng;
  radiusKm: number;
}

export type DiceFilter = AreaFilter | NearFilter;

export const RADIUS_STEPS_KM = [0.5, 1, 2, 5] as const;

function choices(items: { slug: string | null; name: string | null }[]): Choice[] {
  const map = new Map<string, Choice>();
  for (const { slug, name } of items) {
    if (!slug || !name) continue;
    const c = map.get(slug) ?? { slug, name, count: 0 };
    c.count++;
    map.set(slug, c);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Distinct cities, sorted by name. */
export function cityChoices(options: DiceOption[]): Choice[] {
  return choices(options.map((o) => ({ slug: o.citySlug, name: o.cityName })));
}

/** Stadtbezirke of one city that have shops. */
export function boroughChoices(options: DiceOption[], city: string): Choice[] {
  if (!city) return [];
  return choices(options.filter((o) => o.citySlug === city).map((o) => ({ slug: o.boroughSlug, name: o.boroughName })));
}

/** Stadtteile of one city (and Stadtbezirk, if given) that have shops. */
export function districtChoices(options: DiceOption[], city: string, borough = ""): Choice[] {
  if (!city) return [];
  return choices(
    options
      .filter((o) => o.citySlug === city && (!borough || o.boroughSlug === borough))
      .map((o) => ({ slug: o.districtSlug, name: o.districtName }))
  );
}

/** Shops matching the filter. */
export function filterPool(options: DiceOption[], filter: DiceFilter): DiceOption[] {
  if (filter.mode === "near") {
    return options.filter((o) => distanceKm(filter.center, o) <= filter.radiusKm);
  }
  const { city, borough, district } = filter;
  if (!city) return options;
  return options.filter(
    (o) =>
      o.citySlug === city &&
      (!borough || o.boroughSlug === borough) &&
      (!district || o.districtSlug === district)
  );
}

/** Good scores come up more often; unrated shops get a fair chance. */
export function diceWeight(score: number | null): number {
  return score === null ? 3 : Math.max(0.2, score - 1.5) ** 2;
}

/** Weighted random pick. `rand` returns a number in [0, 1). */
export function pickWeighted<T extends { score: number | null }>(pool: T[], rand: () => number = Math.random): T | null {
  if (!pool.length) return null;
  const weights = pool.map((o) => diceWeight(o.score));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  return pool.find((_, i) => (r -= weights[i]) < 0) ?? pool[pool.length - 1];
}
