import { average, CATEGORIES, scoreFor, type CategoryKey, type KindFilter } from "@/lib/scoring";
import type { ShopAggregate } from "@/lib/shops";

export interface GroupStat {
  key: string;
  name: string;
  href: string;
  subtitle?: string;
  shopCount: number;
  ratedCount: number;
  ratingCount: number;
  /** Mean of the shop scores (each shop weighs the same). */
  score: number | null;
  scoreNormal: number | null;
  scoreVeggie: number | null;
  avgPrice: number | null;
  best: { id: string; name: string; score: number } | null;
  categories: Record<CategoryKey, number | null>;
}

function buildGroup(
  key: string,
  name: string,
  href: string,
  shops: ShopAggregate[],
  kind: KindFilter,
  subtitle?: string
): GroupStat {
  const rated = shops.filter((s) => scoreFor(s, kind) !== null);
  const best = rated.reduce<ShopAggregate | null>(
    (b, s) => (!b || (scoreFor(s, kind) ?? 0) > (scoreFor(b, kind) ?? 0) ? s : b),
    null
  );
  const categories = {} as Record<CategoryKey, number | null>;
  for (const c of CATEGORIES) {
    categories[c.key] = average(
      rated.map((s) => s.categories[c.key]).filter((v): v is number => v !== null)
    );
  }
  return {
    key,
    name,
    href,
    subtitle,
    shopCount: shops.length,
    ratedCount: rated.length,
    ratingCount: shops.reduce((a, s) => a + s.ratingCount, 0),
    score: average(rated.map((s) => scoreFor(s, kind)!)),
    scoreNormal: average(shops.map((s) => s.overallNormal).filter((v): v is number => v !== null)),
    scoreVeggie: average(shops.map((s) => s.overallVeggie).filter((v): v is number => v !== null)),
    avgPrice: average(shops.map((s) => s.avgPrice).filter((v): v is number => v !== null)),
    best: best ? { id: best.id, name: best.name, score: scoreFor(best, kind)! } : null,
    categories,
  };
}

export function cityStats(shops: ShopAggregate[], kind: KindFilter = "all"): GroupStat[] {
  const groups = new Map<string, ShopAggregate[]>();
  for (const s of shops) {
    const list = groups.get(s.citySlug) ?? [];
    list.push(s);
    groups.set(s.citySlug, list);
  }
  return [...groups.entries()].map(([slug, list]) =>
    buildGroup(slug, list[0].cityName, `/cities/${slug}`, list, kind)
  );
}

export function districtStats(shops: ShopAggregate[], kind: KindFilter = "all"): GroupStat[] {
  const groups = new Map<string, ShopAggregate[]>();
  for (const s of shops) {
    if (!s.districtSlug) continue;
    const k = `${s.citySlug}/${s.districtSlug}`;
    const list = groups.get(k) ?? [];
    list.push(s);
    groups.set(k, list);
  }
  return [...groups.entries()].map(([k, list]) =>
    buildGroup(k, list[0].districtName!, `/cities/${k}`, list, kind, list[0].cityName)
  );
}

/** Sort groups best-first; unrated groups go last. */
export function rankGroups(groups: GroupStat[]): GroupStat[] {
  return [...groups].sort(
    (a, b) => (b.score ?? -1) - (a.score ?? -1) || b.ratingCount - a.ratingCount
  );
}

/** Rank shops by score for a kind (and optionally a category). Unrated excluded. */
export function rankShops(
  shops: ShopAggregate[],
  kind: KindFilter = "all",
  category?: CategoryKey
): Array<ShopAggregate & { score: number }> {
  return shops
    .map((s) => ({
      ...s,
      score: (category ? s.categories[category] : scoreFor(s, kind)) as number | null,
    }))
    .filter((s): s is ShopAggregate & { score: number } => s.score !== null)
    .filter((s) => kind === "all" || scoreFor(s, kind) !== null)
    .sort((a, b) => b.score - a.score || b.ratingCount - a.ratingCount);
}

/** 1-based rank of a shop in a list ranked by overall, or null. */
export function rankOf(shopId: string, shops: ShopAggregate[]): number | null {
  const idx = rankShops(shops).findIndex((s) => s.id === shopId);
  return idx === -1 ? null : idx + 1;
}
