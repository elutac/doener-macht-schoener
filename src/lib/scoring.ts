/**
 * Rating categories. `weight` is the share of the overall score (sums to 1):
 * taste counts most, then value for money, the rest is seasoning.
 * Change weights only here; a migration must then recompute Rating.overall
 * (see prisma/migrations/*_weighted_overall).
 */
export const CATEGORIES = [
  { key: "geschmack", label: "Geschmack", short: "Geschmack", emoji: "😋", hint: null, weight: 0.4 },
  { key: "preisLeistung", label: "Preis-Leistung", short: "P/L", emoji: "💰", hint: null, weight: 0.3 },
  { key: "service", label: "Service", short: "Service", emoji: "😊", hint: "Freundlichkeit & Wartezeit", weight: 0.1 },
  { key: "ambiente", label: "Ambiente", short: "Ambiente", emoji: "🛋️", hint: null, weight: 0.1 },
  { key: "lage", label: "Lage", short: "Lage", emoji: "📍", hint: null, weight: 0.1 },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export type CategoryScores = Record<CategoryKey, number>;

/**
 * Categories that can be left unrated because you can't judge them without
 * being in the shop (which ones, per way of eating: src/lib/consumption.ts).
 * Geschmack, Preis-Leistung and Lage are always rated.
 */
export const OPTIONAL_CATEGORIES = ["service", "ambiente"] as const;
export type OptionalCategoryKey = (typeof OPTIONAL_CATEGORIES)[number];

/** Scores with possibly unrated (null) categories. */
export type MaybeScores = Record<CategoryKey, number | null>;
/** Scores as stored on a rating: only the optional categories can be null. */
export type StoredScores = Omit<CategoryScores, OptionalCategoryKey> & Record<OptionalCategoryKey, number | null>;

/** Effective weight of each rated category: the left-out ones' share goes to the rest in proportion. */
export function effectiveWeights(rated: readonly CategoryKey[]): Partial<Record<CategoryKey, number>> {
  const total = CATEGORIES.reduce((a, c) => a + (rated.includes(c.key) ? c.weight : 0), 0);
  return Object.fromEntries(CATEGORIES.filter((c) => rated.includes(c.key)).map((c) => [c.key, c.weight / total]));
}

/**
 * Overall score = weighted mean of the rated categories, rounded to 2 decimals.
 * Null categories are left out and the remaining weights scaled up to 100 %,
 * so with all five rated this is exactly 40/30/10/10/10.
 */
export function computeOverall(s: MaybeScores): number {
  let sum = 0;
  let weight = 0;
  for (const c of CATEGORIES) {
    const v = s[c.key];
    if (v === null || v === undefined) continue;
    sum += v * c.weight;
    weight += c.weight;
  }
  if (weight === 0) throw new Error("computeOverall: no category rated");
  // Strip float noise before rounding (e.g. 0.1 + 0.2).
  return Math.round(Number(((sum / weight) * 100).toFixed(6))) / 100;
}

/** Average of a list of numbers, or null if empty. */
export function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return Math.round((sum / nums.length) * 100) / 100;
}

/**
 * Average where every voter counts once: first each voter's own mean, then the
 * mean of those. So nobody gets more weight by rating more often. Null values
 * are skipped; voters with only nulls don't count.
 */
export function averagePerVoter<T>(
  items: T[],
  voter: (item: T) => string,
  value: (item: T) => number | null
): number | null {
  const byVoter = new Map<string, { sum: number; count: number }>();
  for (const item of items) {
    const v = value(item);
    if (v === null) continue;
    const entry = byVoter.get(voter(item)) ?? { sum: 0, count: 0 };
    entry.sum += v;
    entry.count++;
    byVoter.set(voter(item), entry);
  }
  // Only the final result is rounded (in average).
  return average([...byVoter.values()].map((e) => e.sum / e.count));
}

/** Map an overall score (1..5) to an emoji for map markers / badges. */
export function scoreEmoji(score: number | null): string {
  if (score === null) return "🥙";
  if (score >= 4.5) return "🌟";
  if (score >= 3.5) return "😋";
  if (score >= 2.5) return "🙂";
  if (score >= 1.5) return "😐";
  return "🤢";
}

/** Short verbal verdict for a score. */
export function scoreLabel(score: number | null): string {
  if (score === null) return "Noch nicht bewertet";
  if (score >= 4.5) return "Legendär";
  if (score >= 4) return "Hervorragend";
  if (score >= 3.5) return "Richtig gut";
  if (score >= 2.5) return "Solide";
  if (score >= 1.5) return "Naja";
  return "Lieber nicht";
}

/** Map an overall score to a hex color for markers / bars. */
export function scoreColor(score: number | null): string {
  if (score === null) return "#7a7266";
  if (score >= 4.5) return "#3fbf6a";
  if (score >= 3.5) return "#9ccc3d";
  if (score >= 2.5) return "#f0a63a";
  if (score >= 1.5) return "#ef7a35";
  return "#e5484d";
}

export const KINDS = ["normal", "veggie"] as const;
export type Kind = (typeof KINDS)[number];
export type KindFilter = "all" | Kind;

export function kindLabel(kind: string): string {
  return kind === "veggie" ? "Veggie 🥬" : "Fleisch 🥩";
}

/** Score of a shop for a given kind filter. */
export function scoreFor(
  s: { overall: number | null; overallNormal: number | null; overallVeggie: number | null },
  kind: KindFilter
): number | null {
  return kind === "normal" ? s.overallNormal : kind === "veggie" ? s.overallVeggie : s.overall;
}

export function formatScore(score: number | null, digits = 1): string {
  return score === null ? "–" : score.toFixed(digits).replace(".", ",");
}

export function formatEuro(v: number | null): string {
  return v === null ? "–" : `${v.toFixed(2).replace(".", ",")} €`;
}
