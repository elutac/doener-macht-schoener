import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getGroupsOf } from "@/lib/groups";
import { parseRaterSelection, RATER_COOKIE, type RaterGroup, type RaterOption, type RaterSelection } from "@/lib/raterSelection";

export interface RaterFilter {
  /** All users in account-creation order (for stable colors). Not for the client: it would list every account. */
  users: RaterOption[];
  /** The viewer's own groups, the only thing to filter by. Empty for guests. */
  groups: RaterGroup[];
  selection: RaterSelection | null;
  /** User ids whose ratings count, or null for everyone. */
  ids: string[] | null;
}

/** The viewer's choice of whose ratings feed rankings and statistics (stored per device). */
export async function getRaterFilter(): Promise<RaterFilter> {
  const [store, viewer, users] = await Promise.all([
    cookies(),
    getCurrentUser(),
    prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
  ]);
  const groups = viewer ? (await getGroupsOf(viewer.id)).map(({ id, name, members }) => ({ id, name, members })) : [];
  const selection = parseRaterSelection(store.get(RATER_COOKIE)?.value, groups);
  return { users, groups, selection, ids: selection?.ids ?? null };
}
