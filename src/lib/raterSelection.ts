/** Pure helpers for the "whose ratings count" view filter (no server imports, testable). */

export const RATER_COOKIE = "raters";

export interface RaterOption {
  id: string;
  name: string;
}

export interface RaterGroup {
  id: string;
  name: string;
  members: RaterOption[];
}

export interface RaterSelection {
  groupId: string;
  /** Selected members, in group order; all of them unless some were deselected. */
  ids: string[];
}

/**
 * Turns the cookie value ("group" or "group:user,user") into a selection, or
 * null for "everyone". `groups` must be the viewer's own groups: anything else
 * (left groups, strangers, cookies from before groups existed) is ignored.
 */
export function parseRaterSelection(value: string | undefined, groups: RaterGroup[]): RaterSelection | null {
  if (!value) return null;
  const [groupId, members] = value.split(":");
  const group = groups.find((g) => g.id === groupId);
  if (!group) return null;
  const all = group.members.map((m) => m.id);
  const wanted = new Set(members?.split(","));
  const ids = all.filter((id) => wanted.has(id));
  return { groupId, ids: ids.length ? ids : all };
}

/** Whole groups are stored without members, so people who join later count automatically. */
export function serializeRaterSelection(group: RaterGroup, ids?: string[]): string {
  return ids && ids.length > 0 && ids.length < group.members.length ? `${group.id}:${ids.join(",")}` : group.id;
}

/** Prisma `where` for ratings under the current selection. */
export function ratingWhere(ids: string[] | null): { userId: { in: string[] } } | undefined {
  return ids ? { userId: { in: ids } } : undefined;
}
