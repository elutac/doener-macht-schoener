import type { Metadata } from "next";
import Link from "next/link";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { cityStats, districtStats, rankGroups, rankShops } from "@/lib/stats";
import { CATEGORIES, type CategoryKey, type KindFilter } from "@/lib/scoring";
import { GroupRanking, KindTabs, ShopRanking } from "@/components/Rankings";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rankings" };

type Scope = "shops" | "cities" | "districts";
interface SP { scope?: string; kind?: string; city?: string; cat?: string }

export default async function RankingsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const scope: Scope = sp.scope === "cities" || sp.scope === "districts" ? sp.scope : "shops";
  const kind: KindFilter = sp.kind === "normal" || sp.kind === "veggie" ? sp.kind : "all";
  const cat = CATEGORIES.find((c) => c.key === sp.cat)?.key as CategoryKey | undefined;
  const raters = await getRaterFilter();
  const all = await getShopAggregates(undefined, raters.ids);

  const cities = [...new Map(all.map((s) => [s.citySlug, s.cityName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const citySlug = cities.some(([s]) => s === sp.city) ? sp.city : undefined;
  const scoped = citySlug ? all.filter((s) => s.citySlug === citySlug) : all;

  const href = (patch: Partial<SP>) => {
    const next = { scope, kind, city: citySlug, cat, ...patch };
    const p = new URLSearchParams();
    if (next.scope && next.scope !== "shops") p.set("scope", next.scope);
    if (next.kind && next.kind !== "all") p.set("kind", next.kind);
    if (next.city && next.scope !== "cities") p.set("city", next.city);
    if (next.cat && next.scope === "shops") p.set("cat", next.cat);
    return `/rankings${p.size ? `?${p}` : ""}`;
  };

  const scopes: Array<{ key: Scope; label: string }> = [
    { key: "shops", label: "🥙 Läden" },
    { key: "cities", label: "🏙️ Städte" },
    { key: "districts", label: "🗺️ Stadtteile" },
  ];

  const cityName = cities.find(([s]) => s === citySlug)?.[1];
  const title =
    scope === "cities" ? "Städte-Ranking" :
    scope === "districts" ? `Stadtteil-Ranking${cityName ? ` · ${cityName}` : ""}` :
    `${cat ? CATEGORIES.find((c) => c.key === cat)!.label : "Bester Döner"}${cityName ? ` in ${cityName}` : " insgesamt"}`;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Hall of Fame" title="Rankings" subtitle="Insgesamt, pro Stadt und pro Stadtteil." />

      <div className="card space-y-3 p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="segmented grid grid-cols-3 sm:inline-flex">
            {scopes.map((s) => (
              <Link key={s.key} href={href({ scope: s.key })} data-active={scope === s.key} scroll={false}>{s.label}</Link>
            ))}
          </div>
          <KindTabs kind={kind} hrefFor={(k) => href({ kind: k })} />
        </div>
        {scope !== "cities" && cities.length > 1 && (
          <div className="scroll-row">
            <Link href={href({ city: undefined })} scroll={false} className="pill" data-active={!citySlug}>Alle Städte</Link>
            {cities.map(([slug, name]) => (
              <Link key={slug} href={href({ city: slug })} scroll={false} className="pill" data-active={citySlug === slug}>{name}</Link>
            ))}
          </div>
        )}
        {scope === "shops" && (
          <div className="scroll-row">
            <Link href={href({ cat: undefined })} scroll={false} className="pill" data-active={!cat}>⭐ Gesamt</Link>
            {CATEGORIES.map((c) => (
              <Link key={c.key} href={href({ cat: c.key })} scroll={false} className="pill" data-active={cat === c.key}>
                {c.emoji} {c.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      <section className="animate-fade-up">
        <h2 className="mb-4 font-display text-xl font-semibold">{title}</h2>
        {scope === "shops" && <ShopRanking shops={rankShops(scoped, kind, cat)} />}
        {scope === "cities" && <GroupRanking groups={rankGroups(cityStats(all, kind))} />}
        {scope === "districts" && (
          <>
            <GroupRanking groups={rankGroups(districtStats(scoped, kind))} />
            {!all.some((s) => s.districtId) && (
              <p className="mt-3 text-sm text-ink/45">Ordne Läden einem Stadtteil zu, damit sie hier auftauchen.</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
