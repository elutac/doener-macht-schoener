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

/** Overall score = weighted mean of the five category scores, rounded to 2 decimals. */
export function computeOverall(s: CategoryScores): number {
  const sum = CATEGORIES.reduce((acc, c) => acc + s[c.key] * c.weight, 0);
  // Scores are halves, so the sum has at most two decimals; this only strips float noise.
  return Math.round(Number((sum * 100).toFixed(6))) / 100;
}

/** Average of a list of numbers, or null if empty. */
export function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return Math.round((sum / nums.length) * 100) / 100;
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
  return kind === "veggie" ? "Veggie 🥬" : "Normal 🥩";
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
