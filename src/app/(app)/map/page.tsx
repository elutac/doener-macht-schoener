import type { Metadata } from "next";
import { getShopAggregates } from "@/lib/shops";
import { PageHeader } from "@/components/ui";
import MapClient from "./MapClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Karte" };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const shops = await getShopAggregates();
  const { city } = await searchParams;
  return (
    <div>
      <PageHeader eyebrow="Überblick" title="Karte" subtitle="Farbe = Score. Grün ist legendär, rot lieber meiden." />
      <MapClient shops={shops} initialCity={city} />
    </div>
  );
}
