import { average, CATEGORIES, type CategoryKey, type OptionalCategoryKey } from "@/lib/scoring";

/**
 * Where a döner was eaten: on site, taken away or delivered. Optional per
 * rating (null = not stated, e.g. every rating from before this existed).
 *
 * Categories you can't judge without sitting in the shop are hidden in the
 * form, stored as null and left out of the overall score (the remaining
 * weights are scaled up to 100 %). Change the mapping in SKIPPED_CATEGORIES.
 */
export const CONSUMPTIONS = [
  { key: "vor_ort", label: "Vor Ort", emoji: "🍽️" },
  { key: "mitnahme", label: "Mitnahme", emoji: "🥡" },
  { key: "lieferung", label: "Lieferung", emoji: "🛵" },
] as const;

export type Consumption = (typeof CONSUMPTIONS)[number]["key"];

/** Categories not rated for a way of eating. Mitnahme: you still meet the staff and wait, but don't sit there. */
export const SKIPPED_CATEGORIES: Record<Consumption, readonly OptionalCategoryKey[]> = {
  vor_ort: [],
  mitnahme: ["ambiente"],
  lieferung: ["ambiente", "service"],
};

/** Categories that are rated (and count towards the overall) for this way of eating; null = not stated = all. */
export function ratedCategories(consumption: string | null | undefined): CategoryKey[] {
  const skipped: readonly CategoryKey[] = isConsumption(consumption) ? SKIPPED_CATEGORIES[consumption] : [];
  return CATEGORIES.map((c) => c.key).filter((k) => !skipped.includes(k));
}
export type ConsumptionFilter = "all" | Consumption;

export function isConsumption(v: unknown): v is Consumption {
  return CONSUMPTIONS.some((c) => c.key === v);
}

/** "🥡 Mitnahme", or null when not stated / unknown. */
export function consumptionLabel(v: string | null | undefined): string | null {
  const c = CONSUMPTIONS.find((c) => c.key === v);
  return c ? `${c.emoji} ${c.label}` : null;
}

/** API input: missing, null or "" means "not stated"; anything else must be a known key. */
export function parseConsumption(v: unknown): { ok: true; value: Consumption | null } | { ok: false } {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  return isConsumption(v) ? { ok: true, value: v } : { ok: false };
}

/** URL search param → filter; anything unknown shows everything. */
export function parseConsumptionFilter(v: string | string[] | undefined): ConsumptionFilter {
  return isConsumption(v) ? v : "all";
}

export function filterByConsumption<T extends { consumption: string | null }>(ratings: T[], filter: ConsumptionFilter): T[] {
  return filter === "all" ? ratings : ratings.filter((r) => r.consumption === filter);
}

export interface ConsumptionStat {
  key: Consumption;
  label: string;
  emoji: string;
  count: number;
  avgOverall: number | null;
  avgPrice: number | null;
}

/** Count, Ø overall and Ø price per way of eating, plus how many ratings don't say. */
export function consumptionBreakdown(
  ratings: Array<{ consumption: string | null; overall: number; priceEuro: number | null }>
): { stats: ConsumptionStat[]; unset: number } {
  const stats = CONSUMPTIONS.map((c) => {
    const rs = ratings.filter((r) => r.consumption === c.key);
    return {
      key: c.key,
      label: c.label,
      emoji: c.emoji,
      count: rs.length,
      avgOverall: average(rs.map((r) => r.overall)),
      avgPrice: average(rs.map((r) => r.priceEuro).filter((p): p is number => p !== null)),
    };
  });
  return { stats, unset: ratings.filter((r) => !isConsumption(r.consumption)).length };
}
