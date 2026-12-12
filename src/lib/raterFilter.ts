import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { parseRaterSelection, RATER_COOKIE, type RaterOption } from "@/lib/raterSelection";

export interface RaterFilter {
  /** All users in account-creation order. */
  users: RaterOption[];
  /** Selected user ids, or null when everyone's ratings count. */
  ids: string[] | null;
}

/** The viewer's choice of whose ratings feed rankings and statistics (stored per device). */
export async function getRaterFilter(): Promise<RaterFilter> {
  const [store, users] = await Promise.all([
    cookies(),
    prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
  ]);
  return { users, ids: parseRaterSelection(store.get(RATER_COOKIE)?.value, users) };
}
