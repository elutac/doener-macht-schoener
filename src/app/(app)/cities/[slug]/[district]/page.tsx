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
import { formatEuro, scoreFor, scoreLabel, type KindFilter } from "@/lib/scoring";
import MiniMap from "@/components/MiniMap";
import ShopCard from "@/components/ShopCard";
import { KindTabs, ShopRanking } from "@/components/Rankings";
import { BoroughField, RenameDelete } from "@/components/PlaceAdmin";
import { CategoryBars, EmptyState, PageHeader, ScoreRing, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

type Params = { slug: string; district: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, district } = await params;
  const city = await prisma.city.findUnique({ where: { slug, ...LIVE } });
  const d = city ? await prisma.district.findUnique({ where: { cityId_slug: { cityId: city.id, slug: district } } }) : null;
  return { title: d ? `${d.name}, ${city!.name}` : "Stadtteil" };
}

export default async function DistrictPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { slug, district: dslug } = await params;
  const k = (await searchParams).kind;
  const kind: KindFilter = k === "normal" || k === "veggie" ? k : "all";
  const user = await getCurrentUser();
  const city = await prisma.city.findUnique({ where: { slug, ...LIVE } });
  if (!city) notFound();
  const district = await prisma.district.findUnique({
    where: { cityId_slug: { cityId: city.id, slug: dslug } },
    include: { borough: true },
  });
  if (!district) notFound();

  const raters = await getRaterFilter();
  const cityShops = await getShopAggregates({ cityId: city.id }, raters.ids);
  const shops = cityShops.filter((s) => s.districtId === district.id);
  const ranked = rankShops(shops, kind);
  const unrated = shops.filter((s) => scoreFor(s, kind) === null);
  const allDistricts = rankGroups(districtStats(cityShops, kind));
  const me = allDistricts.find((g) => g.key === `${slug}/${dslug}`);
  const rank = me && me.score !== null ? allDistricts.indexOf(me) + 1 : null;
  const href = (kk: KindFilter) => `/cities/${slug}/${dslug}${kk === "all" ? "" : `?kind=${kk}`}`;

  return (
    <div className="space-y-8">
      <PageHeader
        crumbs={[{ href: "/cities", label: "Städte" }, { href: `/cities/${slug}`, label: city.name }]}
        eyebrow={rank ? `#${rank} von ${allDistricts.filter((g) => g.score !== null).length} Stadtteilen in ${city.name}` : `Stadtteil in ${city.name}`}
        title={district.name}
        subtitle={`${district.borough ? `Stadtbezirk ${district.borough.name} · ` : ""}${shops.length} Läden · ${scoreLabel(me?.score ?? null)}`}
        actions={
          user && <>
            <Link href={`/shops/new?city=${slug}&district=${dslug}`} className="btn-primary"><Plus size={16} /> Laden hier</Link>
            <RenameDelete
              canDelete={user.isAdmin}
              kind="districts"
              id={district.id}
              name={district.name}
              renameBase={`/cities/${slug}/`}
              afterDelete={`/cities/${slug}`}
              deleteHint={`Stadtteil ${district.name} löschen? Die Läden bleiben erhalten (ohne Stadtteil).`}
            />
          </>
        }
      />
      {user && <BoroughField districtId={district.id} borough={district.borough?.name ?? null} />}

      {shops.length === 0 ? (
        <EmptyState
          emoji="🗺️"
          title={`Noch keine Läden in ${district.name}`}
          action={user && <Link href={`/shops/new?city=${slug}&district=${dslug}`} className="btn-primary">Laden anlegen</Link>}
        />
      ) : (
        <>
          {me && (
            <div className="grid gap-4 md:grid-cols-[auto_1fr_1fr]">
              <div className="card flex items-center gap-4 p-5">
                <ScoreRing score={me.score} size={96} />
                <div className="text-sm">
                  <div className="text-xs text-ink/45">Ø Preis</div>
                  <div className="font-display text-xl font-bold">{formatEuro(me.avgPrice)}</div>
                  <div className="mt-2 text-xs text-ink/45">Bewertungen</div>
                  <div className="font-display text-xl font-bold">{me.ratingCount}</div>
                </div>
              </div>
              <div className="card p-5"><CategoryBars values={me.categories} compact /></div>
              <div className="card overflow-hidden">
                <MiniMap
                  height={200}
                  interactive
                  shops={shops.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, overall: s.overall, subtitle: s.address, firstPhoto: s.firstPhoto }))}
                />
              </div>
            </div>
          )}
          <section>
            <SectionTitle action={<KindTabs kind={kind} hrefFor={href} />}>Ranking in {district.name}</SectionTitle>
            <ShopRanking shops={ranked} showCity={false} />
          </section>
          {unrated.length > 0 && (
            <section>
              <SectionTitle>Noch nicht bewertet</SectionTitle>
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {unrated.map((s) => <ShopCard key={s.id} shop={s} kind={kind} />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
