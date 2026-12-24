import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { districtStats, rankGroups, rankShops } from "@/lib/stats";
import { CATEGORIES, formatEuro, scoreFor, scoreLabel, type KindFilter } from "@/lib/scoring";
import MiniMap from "@/components/MiniMap";
import { GroupRanking, KindTabs, ShopRanking } from "@/components/Rankings";
import { AddDistrict, DetectBoroughs, RenameDelete } from "@/components/PlaceAdmin";
import { CategoryBars, EmptyState, PageHeader, ScoreRing, SectionTitle, StatTile } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const city = await prisma.city.findUnique({ where: { slug, ...LIVE }, select: { name: true } });
  return { title: city?.name ?? "Stadt" };
}

function parseKind(k?: string): KindFilter {
  return k === "normal" || k === "veggie" ? k : "all";
}

export default async function CityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { slug } = await params;
  const kind = parseKind((await searchParams).kind);
  const user = await getCurrentUser();
  const city = await prisma.city.findUnique({
    where: { slug, ...LIVE },
    include: { districts: { orderBy: { name: "asc" }, include: { _count: { select: { shops: { where: LIVE } } } } } },
  });
  if (!city) notFound();

  const raters = await getRaterFilter();
  const [shops, allShops] = await Promise.all([getShopAggregates({ cityId: city.id }, raters.ids), getShopAggregates(undefined, raters.ids)]);
  const ranked = rankShops(shops, kind);
  const districts = rankGroups(districtStats(shops, kind));
  // Districts without shops still appear (unranked) so they can be managed.
  const emptyDistricts = city.districts.filter((d) => d._count.shops === 0);
  const score = ranked.length ? ranked.reduce((a, s) => a + s.score, 0) / ranked.length : null;

  // City's position among all cities.
  const cityScores = new Map<string, number[]>();
  for (const s of allShops) {
    const v = scoreFor(s, kind);
    if (v !== null) cityScores.set(s.cityId, [...(cityScores.get(s.cityId) ?? []), v]);
  }
  const cityRank =
    score === null
      ? null
      : [...cityScores.values()].map((l) => l.reduce((a, b) => a + b, 0) / l.length).filter((v) => v > score).length + 1;

  const categories = Object.fromEntries(
    CATEGORIES.map((c) => {
      const vals = shops.map((s) => s.categories[c.key]).filter((v): v is number => v !== null);
      return [c.key, vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null];
    })
  ) as Record<(typeof CATEGORIES)[number]["key"], number | null>;
  const prices = shops.map((s) => s.avgPrice).filter((v): v is number => v !== null);
  const totalRatings = shops.reduce((a, s) => a + s.ratingCount, 0);
  const href = (k: KindFilter) => `/cities/${slug}${k === "all" ? "" : `?kind=${k}`}`;

  return (
    <div className="space-y-8">
      <PageHeader
        crumbs={[{ href: "/cities", label: "Städte" }]}
        eyebrow={cityRank ? `#${cityRank} von ${cityScores.size} Städten` : "Stadt"}
        title={city.name}
        subtitle={`${shops.length} Läden · ${city.districts.length} Stadtteile · ${scoreLabel(score)}`}
        actions={
          user && <>
            <Link href={`/shops/new?city=${slug}`} className="btn-primary"><Plus size={16} /> Laden hier</Link>
            <RenameDelete
              canDelete={user.isAdmin}
              kind="cities"
              id={city.id}
              name={city.name}
              renameBase="/cities/"
              afterDelete="/cities"
              deleteHint={`${city.name} löschen? Geht nur, wenn keine Läden mehr drin sind.`}
            />
          </>
        }
      />

      {shops.length === 0 ? (
        <EmptyState
          emoji="🏙️"
          title={`Noch keine Läden in ${city.name}`}
          text={user ? "Leg den ersten Döner-Spot dieser Stadt an." : "Hier wurde noch nichts getestet."}
          action={user && <Link href={`/shops/new?city=${slug}`} className="btn-primary">Ersten Laden anlegen</Link>}
        />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
            <div className="card flex items-center gap-5 p-5">
              <ScoreRing score={score} size={112} />
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div><div className="text-xs text-ink/45">Bewertet</div><div className="font-display text-xl font-bold">{ranked.length}/{shops.length}</div></div>
                <div><div className="text-xs text-ink/45">Bewertungen</div><div className="font-display text-xl font-bold">{totalRatings}</div></div>
                <div><div className="text-xs text-ink/45">Ø Preis</div><div className="font-display text-xl font-bold">{formatEuro(prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null)}</div></div>
                <div><div className="text-xs text-ink/45">Stadtteile</div><div className="font-display text-xl font-bold">{city.districts.length}</div></div>
              </div>
            </div>
            <div className="card p-5"><CategoryBars values={categories} compact /></div>
          </div>

          <section>
            <SectionTitle action={<KindTabs kind={kind} hrefFor={href} />}>Bester Döner in {city.name}</SectionTitle>
            <ShopRanking shops={ranked} />
          </section>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle>Stadtteil-Ranking</SectionTitle>
          <div className="space-y-3">
            <GroupRanking groups={districts} />
            {emptyDistricts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {emptyDistricts.map((d) => (
                  <Link key={d.id} href={`/cities/${slug}/${d.slug}`} className="chip hover:text-gold">{d.name} · leer</Link>
                ))}
              </div>
            )}
            {user && <AddDistrict cityId={city.id} citySlug={slug} />}
            {user && (
              <DetectBoroughs
                districts={city.districts.filter((d) => !d.boroughId && d._count.shops > 0).map((d) => ({ id: d.id, name: d.name }))}
              />
            )}
          </div>
        </section>
        <section>
          <SectionTitle>Karte</SectionTitle>
          <div className="card overflow-hidden">
            {shops.length > 0 ? (
              <MiniMap
                height={380}
                interactive
                shops={shops.map((s) => ({
                  id: s.id, name: s.name, lat: s.lat, lng: s.lng,
                  overall: scoreFor(s, kind) ?? s.overall,
                  subtitle: s.districtName, firstPhoto: s.firstPhoto,
                }))}
              />
            ) : (
              <div className="flex h-[200px] items-center justify-center text-sm text-ink/40">Noch nichts auf der Karte</div>
            )}
          </div>
        </section>
      </div>

      {shops.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(["geschmack", "preisLeistung", "service", "ambiente"] as const).map((k) => {
            const best = rankShops(shops, "all", k)[0];
            const c = CATEGORIES.find((x) => x.key === k)!;
            return (
              <StatTile
                key={k}
                label={`${c.emoji} ${c.label}`}
                value={best ? <Link href={`/shops/${best.id}`} className="hover:text-gold">{best.name}</Link> : "–"}
                hint={best ? `${best.score.toFixed(1).replace(".", ",")} Punkte` : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
