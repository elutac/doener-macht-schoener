import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth";
import { getCityOptions } from "@/lib/cities";
import { PageHeader } from "@/components/ui";
import DiscoverClient from "./DiscoverClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Läden finden" };

export default async function DiscoverPage() {
  await requireAdminPage("/shops/discover", "/shops");
  const cities = await getCityOptions();
  return (
    <div>
      <PageHeader
        eyebrow="Automatisch"
        title="Läden finden"
        subtitle="Alle Dönerläden einer Stadt aus OpenStreetMap finden und mit einem Tipp übernehmen."
        crumbs={[{ href: "/shops", label: "Läden" }]}
      />
      <DiscoverClient cities={cities.map((c) => ({ name: c.name }))} />
    </div>
  );
}
