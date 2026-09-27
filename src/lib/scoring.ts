export const CATEGORIES = [
  { key: "ambiente", label: "Ambiente" },
  { key: "freundlichkeit", label: "Freundlichkeit" },
  { key: "lage", label: "Lage" },
  { key: "preisLeistung", label: "Preis-Leistung" },
  { key: "geschmack", label: "Geschmack" },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export interface CategoryScores {
  ambiente: number;
  freundlichkeit: number;
  lage: number;
  preisLeistung: number;
  geschmack: number;
}

/** Overall score = mean of the five category scores, rounded to 2 decimals. */
export function computeOverall(s: CategoryScores): number {
  const sum =
    s.ambiente + s.freundlichkeit + s.lage + s.preisLeistung + s.geschmack;
  return Math.round((sum / CATEGORIES.length) * 100) / 100;
}

/** Average of a list of numbers, or null if empty. */
export function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return Math.round((sum / nums.length) * 100) / 100;
}

/** Map an overall score (1..5) to an emoji for map markers / badges. */
export function scoreEmoji(score: number | null): string {
  if (score === null) return "⚪";
  if (score >= 4.5) return "🌟";
  if (score >= 3.5) return "😋";
  if (score >= 2.5) return "🙂";
  if (score >= 1.5) return "😐";
  return "🤢";
}

/** Map an overall score to a hex color for markers / bars (brand palette). */
export function scoreColor(score: number | null): string {
  if (score === null) return "#6b7280";
  if (score >= 4.5) return "#22c55e";
  if (score >= 3.5) return "#84cc16";
  if (score >= 2.5) return "#e8a13a";
  if (score >= 1.5) return "#f97316";
  return "#ef4444";
}

export const KINDS = ["normal", "veggie"] as const;
export type Kind = (typeof KINDS)[number];

export function kindLabel(kind: string): string {
  return kind === "veggie" ? "Veggie 🥬" : "Normal 🥩";
}
