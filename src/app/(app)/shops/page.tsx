import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import ShopBrowser from "./ShopBrowser";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Läden" };

export default async function ShopsPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; district?: string }>;
}) {
  const sp = await searchParams;
  const raters = await getRaterFilter();
  const [shops, user] = await Promise.all([getShopAggregates(undefined, raters.ids), getCurrentUser()]);
  const rated = shops.filter((s) => s.ratingCount > 0).length;
  return (
    <div>
      <PageHeader
        eyebrow="Alle Spots"
        title="Läden"
        subtitle={`${shops.length} Läden · ${rated} bewertet · ${shops.length - rated} noch offen`}
        actions={
          user && (
            <>
              {user.isAdmin && <Link href="/shops/discover" className="btn"><Sparkles size={16} /> Läden finden</Link>}
              <Link href="/shops/new" className="btn-primary hidden sm:inline-flex"><Plus size={16} /> Neuer Laden</Link>
            </>
          )
        }
      />
      <ShopBrowser canEdit={!!user} canDiscover={!!user?.isAdmin} shops={shops} initialCity={sp.city ?? ""} initialDistrict={sp.district ?? ""} />
    </div>
  );
}
