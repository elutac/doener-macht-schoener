import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCityOptions } from "@/lib/cities";
import { requireUser } from "@/lib/auth";
import ShopForm from "@/components/ShopForm";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Laden bearbeiten" };

export default async function EditShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/shops/${id}/edit`);
  const shop = await prisma.shop.findUnique({ where: { id, ...LIVE }, include: { city: true, district: true } });
  if (!shop) notFound();
  const cities = await getCityOptions();

  return (
    <div>
      <PageHeader
        title={`${shop.name} bearbeiten`}
        crumbs={[
          { href: "/shops", label: "Läden" },
          { href: `/shops/${shop.id}`, label: shop.name },
        ]}
      />
      <ShopForm
        cities={cities}
        initial={{
          id: shop.id,
          name: shop.name,
          address: shop.address,
          lat: shop.lat,
          lng: shop.lng,
          cityName: shop.city.name,
          districtName: shop.district?.name ?? "",
          notes: shop.notes ?? "",
          website: shop.website ?? "",
          phone: shop.phone ?? "",
          openingHours: shop.openingHours ?? "",
        }}
      />
    </div>
  );
}
