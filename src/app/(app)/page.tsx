import { getShopAggregates } from "@/lib/shops";
import ShopList from "./ShopList";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const shops = await getShopAggregates();
  return (
    <div>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-doener-cream">Läden</h1>
          <p className="text-sm text-doener-cream/50">
            {shops.length} {shops.length === 1 ? "Laden" : "Läden"} bewertet
          </p>
        </div>
      </div>
      <ShopList shops={shops} />
    </div>
  );
}
