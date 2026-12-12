/** Pure helpers for the "whose ratings count" view filter (no server imports, testable). */

export const RATER_COOKIE = "raters";

export interface RaterOption {
  id: string;
  name: string;
}

/**
 * Turns the cookie value into the selected user ids, or null for "everyone".
 * Unknown ids are dropped; an empty or complete selection means everyone.
 */
export function parseRaterSelection(value: string | undefined, users: RaterOption[]): string[] | null {
  if (!value) return null;
  const known = new Set(users.map((u) => u.id));
  const ids = [...new Set(value.split(",").map((s) => s.trim()))].filter((id) => known.has(id));
  if (ids.length === 0 || ids.length === known.size) return null;
  return users.filter((u) => ids.includes(u.id)).map((u) => u.id);
}

export function serializeRaterSelection(ids: string[] | null): string {
  return ids && ids.length ? ids.join(",") : "";
}

/** Prisma `where` for ratings under the current selection. */
export function ratingWhere(ids: string[] | null): { userId: { in: string[] } } | undefined {
  return ids ? { userId: { in: ids } } : undefined;
}
