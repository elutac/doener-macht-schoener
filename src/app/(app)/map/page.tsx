import { getShopAggregates } from "@/lib/shops";
import MapClient from "./MapClient";
import type { MapShop } from "@/components/MapView";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const aggregates = await getShopAggregates();

  const toMapShop = (s: (typeof aggregates)[number], overall: number | null): MapShop => ({
    id: s.id,
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    overall,
    city: s.city,
    firstPhoto: s.firstPhoto,
  });

  const allShops = aggregates.map((s) => toMapShop(s, s.overall));
  const normalShops = aggregates
    .filter((s) => s.overallNormal !== null)
    .map((s) => toMapShop(s, s.overallNormal));
  const veggieShops = aggregates
    .filter((s) => s.overallVeggie !== null)
    .map((s) => toMapShop(s, s.overallVeggie));

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold text-doener-cream">Karte</h1>
      <MapClient
        allShops={allShops}
        normalShops={normalShops}
        veggieShops={veggieShops}
      />
    </div>
  );
}
