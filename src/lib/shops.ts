import { prisma } from "@/lib/db";
import { average, CATEGORIES } from "@/lib/scoring";

export interface ShopAggregate {
  id: string;
  name: string;
  address: string;
  city: string | null;
  lat: number;
  lng: number;
  notes: string | null;
  ratingCount: number;
  photoCount: number;
  firstPhoto: string | null;
  overall: number | null;
  overallNormal: number | null;
  overallVeggie: number | null;
  avgPrice: number | null;
  categories: Record<string, number | null>;
}

type ShopWithRelations = Awaited<
  ReturnType<typeof prisma.shop.findMany<{ include: { ratings: true; photos: true } }>>
>[number];

export function aggregateShop(shop: ShopWithRelations): ShopAggregate {
  const ratings = shop.ratings;
  const overalls = ratings.map((r) => r.overall);
  const normal = ratings.filter((r) => r.kind === "normal").map((r) => r.overall);
  const veggie = ratings.filter((r) => r.kind === "veggie").map((r) => r.overall);
  const prices = ratings
    .map((r) => r.priceEuro)
    .filter((p): p is number => typeof p === "number");

  const categories: Record<string, number | null> = {};
  for (const c of CATEGORIES) {
    categories[c.key] = average(
      ratings.map((r) => r[c.key as keyof typeof r] as number)
    );
  }

  return {
    id: shop.id,
    name: shop.name,
    address: shop.address,
    city: shop.city,
    lat: shop.lat,
    lng: shop.lng,
    notes: shop.notes,
    ratingCount: ratings.length,
    photoCount: shop.photos.length,
    firstPhoto: shop.photos[0]?.filename ?? null,
    overall: average(overalls),
    overallNormal: average(normal),
    overallVeggie: average(veggie),
    avgPrice: average(prices),
    categories,
  };
}

export async function getShopAggregates(): Promise<ShopAggregate[]> {
  const shops = await prisma.shop.findMany({
    include: { ratings: true, photos: true },
    orderBy: { createdAt: "desc" },
  });
  return shops.map(aggregateShop);
}
