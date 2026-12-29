import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import ShopPicker from "./ShopPicker";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Neue Bewertung" };

export default async function NewRatingPage() {
  const user = await requireUser("/ratings/new");
  const shops = await prisma.shop.findMany({
    where: LIVE,
    select: {
      id: true,
      name: true,
      address: true,
      lat: true,
      lng: true,
      city: { select: { name: true } },
      district: { select: { name: true } },
      ratings: { where: { ...LIVE, userId: user.id }, select: { id: true }, take: 1 },
    },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Wo warst du?" title="Neue Bewertung" subtitle="Laden auswählen und direkt bewerten." />
      <ShopPicker
        shops={shops
          .map((s) => ({
            id: s.id,
            name: s.name,
            address: s.address,
            lat: s.lat,
            lng: s.lng,
            place: s.district ? `${s.district.name}, ${s.city.name}` : s.city.name,
            ratedByMe: s.ratings.length > 0,
          }))
          .sort((a, b) => a.name.localeCompare(b.name, "de"))}
      />
    </div>
  );
}
