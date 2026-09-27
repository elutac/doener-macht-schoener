/**
 * Chart theme — validated against the app's dark surface (#1a1815) with the
 * dataviz skill's validator (all checks PASS). See scoring.ts for score colors.
 *
 * Series colors follow the dataviz categorical slots, stepped for dark:
 *   normal (meat)  → orange  #d95926   veggie → aqua #199e70   (ΔE ok)
 *   Elias          → blue    #3987e5   Johanna → magenta #d55181 (ΔE ok)
 */
export const CHART = {
  surface: "#1a1815",
  grid: "#2c2c2a",
  axis: "#383835",
  ink: "#f5ead6",
  muted: "#898781",

  // kind series
  normal: "#d95926",
  veggie: "#199e70",

  // user series
  elias: "#3987e5",
  johanna: "#d55181",

  gold: "#e8a13a",
} as const;
