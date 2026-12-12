/** Pure helpers for the "Wohin heute?" dice: filtering by city/district and weighted picking. */

export interface DiceOption {
  id: string;
  name: string;
  place: string;
  score: number | null;
  citySlug: string;
  cityName: string;
  districtSlug: string | null;
  districtName: string | null;
}

export interface DiceFilter {
  /** City slug, or "" for every city. */
  city: string;
  /** District slug within the chosen city, or "" for the whole city. */
  district: string;
}

/** Distinct cities, sorted by name. */
export function cityChoices(options: DiceOption[]): { slug: string; name: string }[] {
  const map = new Map(options.map((o) => [o.citySlug, o.cityName]));
  return [...map.entries()].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Distinct districts of one city that have at least one shop, sorted by name. */
export function districtChoices(options: DiceOption[], city: string): { slug: string; name: string }[] {
  if (!city) return [];
  const map = new Map<string, string>();
  for (const o of options) {
    if (o.citySlug === city && o.districtSlug && o.districtName) map.set(o.districtSlug, o.districtName);
  }
  return [...map.entries()].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Shops matching the filter. A district only narrows the pool when a city is set. */
export function filterPool(options: DiceOption[], { city, district }: DiceFilter): DiceOption[] {
  return options.filter((o) => (!city || o.citySlug === city) && (!city || !district || o.districtSlug === district));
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
