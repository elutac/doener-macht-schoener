/**
 * Chart theme — categorical pairs validated with the dataviz validator against
 * the card surface #1a1713 in dark mode (all checks PASS):
 *   normal (meat) #d95926 ↔ veggie #199e70   ·   Elias #3987e5 ↔ Johanna #d55181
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

  elias: "#3987e5",
  johanna: "#d55181",

  gold: "#f2a93b",
} as const;

export const USER_COLORS = [CHART.elias, CHART.johanna] as const;

/** Stable color per rater (follows the entity, never its rank). */
export function userColor(name: string, allNames: string[]): string {
  const sorted = [...allNames].sort();
  const i = sorted.indexOf(name);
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
