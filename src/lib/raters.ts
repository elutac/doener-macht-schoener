/** Helpers for showing any number of raters (no fixed pair of users). */

export interface RaterCount {
  name: string;
  count: number;
}

/**
 * The most active raters, at most `max`, ordered by rating count (desc) and
 * then by their position in `names` (account-creation order) for ties.
 * Raters without ratings are dropped.
 */
export function topRaters(names: string[], countOf: (name: string) => number, max: number): string[] {
  return names
    .map((name, i) => ({ name, i, count: countOf(name) }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .slice(0, max)
    .map((r) => r.name);
}

/** Short "Alex 12 · Sam 9 · +3 weitere" summary of who rated how much. */
export function ratingsHint(raters: RaterCount[], max = 3): string | undefined {
  const active = raters.filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  if (active.length === 0) return undefined;
  const shown = active.slice(0, max).map((r) => `${r.name} ${r.count}`);
  const rest = active.length - max;
  if (rest > 0) shown.push(`+${rest} ${rest === 1 ? "weitere Person" : "weitere"}`);
  return shown.join(" · ");
}
