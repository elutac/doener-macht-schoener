import "server-only";
import { prisma } from "@/lib/db";
import { LIVE, LIVE_PHOTO } from "@/lib/softDelete";
import { average, averagePerVoter, CATEGORIES, type CategoryKey } from "@/lib/scoring";
import { ratingWhere } from "@/lib/raterSelection";

export interface ShopAggregate {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  notes: string | null;
  createdAt: string;
  cityId: string;
  cityName: string;
  citySlug: string;
  districtId: string | null;
  districtName: string | null;
  districtSlug: string | null;
  boroughName: string | null;
  boroughSlug: string | null;
  ratingCount: number;
  /** How many different people rated; each has one vote in the scores below. */
  raterCount: number;
  photoCount: number;
  firstPhoto: string | null;
  overall: number | null;
  overallNormal: number | null;
  overallVeggie: number | null;
  avgPrice: number | null;
  lastVisit: string | null;
  categories: Record<CategoryKey, number | null>;
  /** Average overall per rater name. */
  byUser: Record<string, number>;
}

const shopInclude = {
  ratings: { where: LIVE, include: { user: { select: { name: true } } } },
  photos: { where: LIVE_PHOTO, orderBy: { createdAt: "desc" as const }, select: { filename: true } },
  city: true,
  district: { include: { borough: true } },
} as const;

type ShopWithRelations = Awaited<
  ReturnType<typeof prisma.shop.findMany<{ include: typeof shopInclude }>>
>[number];

export function aggregateShop(shop: ShopWithRelations): ShopAggregate {
  const ratings = shop.ratings;
  type Rating = (typeof ratings)[number];
  // One vote per person: their own ratings are averaged first.
  const vote = (value: (r: Rating) => number | null, rs = ratings) => averagePerVoter(rs, (r) => r.userId, value);

  const categories = {} as Record<CategoryKey, number | null>;
  for (const c of CATEGORIES) categories[c.key] = vote((r) => r[c.key]);

  const byUserLists: Record<string, number[]> = {};
  for (const r of ratings) (byUserLists[r.user.name] ??= []).push(r.overall);
  const byUser: Record<string, number> = {};
  for (const [n, list] of Object.entries(byUserLists)) byUser[n] = average(list)!;

  const lastVisit = ratings.reduce<Date | null>(
    (max, r) => (!max || r.visitedAt > max ? r.visitedAt : max),
    null
  );

  return {
    id: shop.id,
    name: shop.name,
    address: shop.address,
    lat: shop.lat,
    lng: shop.lng,
    notes: shop.notes,
    createdAt: shop.createdAt.toISOString(),
    cityId: shop.cityId,
    cityName: shop.city.name,
    citySlug: shop.city.slug,
    districtId: shop.districtId,
    districtName: shop.district?.name ?? null,
    districtSlug: shop.district?.slug ?? null,
    boroughName: shop.district?.borough?.name ?? null,
    boroughSlug: shop.district?.borough?.slug ?? null,
    ratingCount: ratings.length,
    raterCount: new Set(ratings.map((r) => r.userId)).size,
    photoCount: shop.photos.length,
    firstPhoto: shop.photos[0]?.filename ?? null,
    overall: vote((r) => r.overall),
    overallNormal: vote((r) => r.overall, ratings.filter((r) => r.kind === "normal")),
    overallVeggie: vote((r) => r.overall, ratings.filter((r) => r.kind === "veggie")),
    avgPrice: vote((r) => r.priceEuro),
    lastVisit: lastVisit?.toISOString() ?? null,
    categories,
    byUser,
  };
}

export async function getShopAggregates(
  where?: {
    cityId?: string;
    districtId?: string;
  },
  /** Only count ratings by these users (null/undefined = everyone). */
  raterIds?: string[] | null
): Promise<ShopAggregate[]> {
  const shops = await prisma.shop.findMany({
    where: { ...where, ...LIVE },
    include: { ...shopInclude, ratings: { ...shopInclude.ratings, where: { ...LIVE, ...ratingWhere(raterIds ?? null) } } },
    orderBy: { createdAt: "desc" },
  });
  return shops.map(aggregateShop);
}
