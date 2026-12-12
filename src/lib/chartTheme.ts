/**
 * Chart theme — categorical pairs validated with the dataviz validator against
 * the card surface #1a1713 in dark mode (all checks PASS):
 *   normal (meat) #d95926 ↔ veggie #199e70
 * Rater palette (7 slots, fixed order, validated incl. adjacent-pair CVD separation):
 *   #3987e5 · #d55181 · #d28e05 · #00a888 · #e76624 · #9887ef · #0aac23
 * Single-series magnitude charts use gold.
 */
export const CHART = {
  surface: "#1a1713",
  grid: "#2a251e",
  axis: "#3a342a",
  ink: "#f7eedc",
  muted: "#9a9184",

  normal: "#d95926",
  veggie: "#199e70",

  gold: "#f2a93b",
} as const;

/** Categorical rater colors in fixed order — never cycled, never generated. */
export const USER_COLORS = ["#3987e5", "#d55181", "#d28e05", "#00a888", "#e76624", "#9887ef", "#0aac23"] as const;

/** How many raters a comparison chart shows at most (one per palette slot). */
export const MAX_CHART_RATERS = USER_COLORS.length;

/**
 * Stable color per rater (follows the entity, never its rank).
 * `allNames` must be in account-creation order, so a new user never repaints
 * existing ones. Raters beyond the palette get the neutral muted color.
 */
export function userColor(name: string, allNames: string[]): string {
  const i = allNames.indexOf(name);
  return i >= 0 && i < USER_COLORS.length ? USER_COLORS[i] : CHART.muted;
}

export const tooltipStyle = {
  background: "#231f19",
  border: `1px solid #3a342a`,
  borderRadius: 12,
  color: "#f7eedc",
  fontSize: 12,
  boxShadow: "0 12px 32px -8px rgba(0,0,0,.7)",
} as const;

/**
 * Colors for one comparison chart (at most MAX_CHART_RATERS series). Raters that
 * own a palette slot keep it, so the chart matches their avatar everywhere; raters
 * beyond the palette borrow the slots no one else in this chart uses.
 */
export function chartUserColors(chartNames: string[], allNames: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const n of chartNames) {
    const c = userColor(n, allNames);
    if (c === CHART.muted) continue;
    out.set(n, c);
    used.add(c);
  }
  const free = USER_COLORS.filter((c) => !used.has(c));
  for (const n of chartNames) if (!out.has(n)) out.set(n, free.shift() ?? CHART.muted);
  return out;
}
