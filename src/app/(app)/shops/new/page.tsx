import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCityOptions } from "@/lib/cities";
import { requireUser } from "@/lib/auth";
import ShopForm from "@/components/ShopForm";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Neuer Laden" };

export default async function NewShopPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; district?: string; for?: string }>;
}) {
  const user = await requireUser("/shops/new");
  const sp = await searchParams;
  const cities = await getCityOptions();
  const city = sp.city ? await prisma.city.findUnique({ where: { slug: sp.city, ...LIVE } }) : null;
  const district =
    city && sp.district
      ? await prisma.district.findUnique({ where: { cityId_slug: { cityId: city.id, slug: sp.district } } })
      : null;

  return (
    <div>
      <PageHeader
        eyebrow="Neuer Spot"
        title={sp.for === "rating" ? "Neue Bewertung" : "Laden hinzufügen"}
        subtitle={
          <>
            Google-Maps-Link einfügen oder Adresse suchen, fertig.{" "}
            {user.isAdmin && (
              <Link href="/shops/discover" className="text-gold hover:underline">Oder Läden automatisch finden →</Link>
            )}
          </>
        }
      />
      <ShopForm
        cities={cities}
        initial={{
          name: "",
          address: "",
          lat: null,
          lng: null,
          cityName: city?.name ?? "",
          districtName: district?.name ?? "",
          notes: "",
        }}
      />
    </div>
  );
}
