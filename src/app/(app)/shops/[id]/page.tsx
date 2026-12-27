import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, ExternalLink, Globe, Navigation, Pencil, Phone, Trophy } from "lucide-react";
import { prettyOpeningHours } from "@/lib/hours";
import { prisma } from "@/lib/db";
import { LIVE, LIVE_PHOTO } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { ratingWhere } from "@/lib/raterSelection";
import { rankOf } from "@/lib/stats";
import {
  averagePerVoter,
  CATEGORIES,
  formatEuro,
  formatScore,
  kindLabel,
  scoreLabel,
  type Kind,
} from "@/lib/scoring";
import { photoUrl } from "@/lib/photos";
import {
  CONSUMPTIONS,
  consumptionLabel,
  filterByConsumption,
  isConsumption,
  parseConsumptionFilter,
} from "@/lib/consumption";
import { orderFromColumns, orderSummary } from "@/lib/order";
import type { OrderPresetInfo } from "@/components/OrderFields";
import { googleMapsUrl } from "@/lib/googleMaps";
import { distanceKm, formatDistance } from "@/lib/geo";
import { CHART, chartUserColors, MAX_CHART_RATERS, userColor } from "@/lib/chartTheme";
import { topRaters } from "@/lib/raters";
import StarRating from "@/components/StarRating";
import RatingForm, { type ExistingRating } from "@/components/RatingForm";
import RadarPanel from "@/components/charts/RadarPanel";
import MiniMap from "@/components/MiniMap";
import GooglePlaceImage from "@/components/GooglePlaceImage";
import PhotoGallery from "@/components/PhotoGallery";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import EditRatingButton from "@/components/EditRatingButton";
import { Breadcrumbs, CategoryBars, KindChips, LoginPrompt, ScoreRing, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({ where: { id, ...LIVE }, select: { name: true } });
  return { title: shop?.name ?? "Laden" };
}

export default async function ShopDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ art?: string | string[] }>;
}) {
  const { id } = await params;
  const consumptionFilter = parseConsumptionFilter((await searchParams).art);
  const user = await getCurrentUser();
  const raters = await getRaterFilter();

  const shop = await prisma.shop.findUnique({
    where: { id, ...LIVE },
    include: {
      city: true,
      district: true,
      ratings: {
        where: { ...LIVE, ...ratingWhere(raters.ids) },
        include: { user: { select: { name: true } }, photos: { where: LIVE } },
        orderBy: { visitedAt: "desc" },
      },
      photos: { where: LIVE_PHOTO, orderBy: { createdAt: "desc" }, include: { rating: { include: { user: { select: { name: true } } } } } },
    },
  });
  if (!shop) notFound();

  const all = await getShopAggregates(undefined, raters.ids);
  const agg = all.find((s) => s.id === id)!;
  const cityShops = all.filter((s) => s.cityId === shop.cityId);
  const districtShops = shop.districtId ? all.filter((s) => s.districtId === shop.districtId) : [];

  const ranks = [
    { label: "insgesamt", rank: rankOf(id, all), of: all.filter((s) => s.overall !== null).length, href: "/rankings" },
    {
      label: `in ${shop.city.name}`,
      rank: rankOf(id, cityShops),
      of: cityShops.filter((s) => s.overall !== null).length,
      href: `/cities/${shop.city.slug}`,
    },
    ...(shop.district
      ? [{
          label: `in ${shop.district.name}`,
          rank: rankOf(id, districtShops),
          of: districtShops.filter((s) => s.overall !== null).length,
          href: `/cities/${shop.city.slug}/${shop.district.slug}`,
        }]
      : []),
  ].filter((r) => r.rank !== null);

  const nearby = cityShops
    .filter((s) => s.id !== id)
    .map((s) => ({ ...s, km: distanceKm(shop, s) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);

  // Per-kind / per-user category averages for the radar.
  const shopRatings = shop.ratings;
  const catAvg = (pred: (r: (typeof shopRatings)[number]) => boolean) => {
    const rs = shopRatings.filter(pred);
    const out: Record<string, number | null> = {};
    for (const c of CATEGORIES)
      out[c.key] = averagePerVoter(rs, (r) => r.userId, (r) => r[c.key]);
    return out;
  };
  const raterNames = [...new Set(shop.ratings.map((r) => r.user.name))];
  const kindSeries = [
    agg.overallNormal !== null && { key: "normal", name: "Fleisch 🥩", color: CHART.normal, values: catAvg((r) => r.kind === "normal") },
    agg.overallVeggie !== null && { key: "veggie", name: "Veggie 🥬", color: CHART.veggie, values: catAvg((r) => r.kind === "veggie") },
  ].filter(Boolean) as Array<{ key: string; name: string; color: string; values: Record<string, number | null> }>;
  const allRaters = raters.users.map((u) => u.name);
  const chartRaters = topRaters(raterNames, (n) => shop.ratings.filter((r) => r.user.name === n).length, MAX_CHART_RATERS);
  const chartColors = chartUserColors(chartRaters, allRaters);

  const mine = user ? shop.ratings.filter((r) => r.userId === user.id) : [];
  const existing: Partial<Record<Kind, ExistingRating>> = {};
  for (const r of mine) {
    existing[r.kind as Kind] = {
      id: r.id,
      geschmack: r.geschmack,
      preisLeistung: r.preisLeistung,
      service: r.service,
      ambiente: r.ambiente,
      lage: r.lage,
      priceEuro: r.priceEuro,
      comment: r.comment,
      visitedAt: r.visitedAt.toISOString(),
      consumption: isConsumption(r.consumption) ? r.consumption : null,
      order: orderFromColumns(r),
      photos: r.photos.map((p) => ({ id: p.id, filename: p.filename })),
    };
  }
  const presets: OrderPresetInfo[] = user
    ? (
        await prisma.orderPreset.findMany({
          where: { userId: user.id, OR: [{ shopId: null }, { shopId: shop.id }] },
        })
      ).flatMap((p) => {
        const order = orderFromColumns(p);
        return order ? [{ shopId: p.shopId, kind: p.kind as Kind, order }] : [];
      })
    : [];
  // Show the user's own rating first; otherwise start with their usual kind.
  const roleKind: Kind = user?.role.includes("veggie") ? "veggie" : "normal";
  const defaultKind: Kind =
    existing[roleKind] || (!existing.normal && !existing.veggie)
      ? roleKind
      : existing.normal
        ? "normal"
        : "veggie";

  // "Vor Ort / Mitnahme / Lieferung" filter for the list below; only offered once someone has stated it.
  const consumptionCounts = new Map(CONSUMPTIONS.map((c) => [c.key, shop.ratings.filter((r) => r.consumption === c.key).length]));
  const showConsumptionFilter = [...consumptionCounts.values()].some((n) => n > 0);
  const listedRatings = filterByConsumption(shop.ratings, consumptionFilter);

  const googleKey = process.env.GOOGLE_MAPS_BROWSER_KEY;
  const cover = shop.photos[0]?.filename;
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lng}`;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="card relative overflow-hidden">
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(cover)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30 blur-[2px]" />
            <div className="absolute inset-0 bg-gradient-to-r from-card via-card/90 to-card/50" />
          </>
        )}
        <div className="relative md:flex md:items-center">
        {googleKey && (
          <div className="p-3 pb-0 md:w-72 md:shrink-0 md:p-5 md:pr-0 lg:w-96">
            <GooglePlaceImage
              key={shop.id}
              apiKey={googleKey}
              name={shop.name}
              address={shop.address}
              lat={shop.lat}
              lng={shop.lng}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
          <div className="min-w-0 flex-1">
            <Breadcrumbs
              items={[
                { href: "/shops", label: "Läden" },
                { href: `/cities/${shop.city.slug}`, label: shop.city.name },
                ...(shop.district ? [{ href: `/cities/${shop.city.slug}/${shop.district.slug}`, label: shop.district.name }] : []),
              ]}
            />
            <h1 className="page-title break-words">{shop.name}</h1>
            <p className="mt-1.5 text-sm text-ink/55">{shop.address}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <KindChips normal={agg.overallNormal} veggie={agg.overallVeggie} />
              {agg.avgPrice !== null && <span className="chip">Ø {formatEuro(agg.avgPrice)}</span>}
              {ranks.map((r) => (
                <Link key={r.label} href={r.href} className="chip hover:border-gold/50 hover:text-gold">
                  <Trophy size={11} className="text-gold" /> #{r.rank} {r.label}
                  <span className="text-ink/35">/{r.of}</span>
                </Link>
              ))}
            </div>
            {shop.notes && <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink/70">{shop.notes}</p>}
            {(shop.openingHours || shop.phone || shop.website) && (
              <div className="mt-4 flex flex-col gap-1.5 text-sm text-ink/65">
                {shop.openingHours && (
                  <div className="flex gap-2">
                    <Clock size={15} className="mt-0.5 shrink-0 text-gold/70" />
                    <div>{prettyOpeningHours(shop.openingHours).map((l) => <div key={l}>{l}</div>)}</div>
                  </div>
                )}
                {shop.phone && (
                  <a href={`tel:${shop.phone.replace(/[^+\d]/g, "")}`} className="flex items-center gap-2 hover:text-gold">
                    <Phone size={15} className="shrink-0 text-gold/70" /> {shop.phone}
                  </a>
                )}
                {shop.website && (
                  <a
                    href={/^https?:\/\//.test(shop.website) ? shop.website : `https://${shop.website}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-2 truncate hover:text-gold"
                  >
                    <Globe size={15} className="shrink-0 text-gold/70" />
                    <span className="truncate">{shop.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>
                  </a>
                )}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {user && <a href="#bewerten" className="btn-primary">⭐ Bewerten</a>}
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn">
                <Navigation size={15} /> Route
              </a>
              <a href={googleMapsUrl(shop)} target="_blank" rel="noreferrer" className="btn">
                <ExternalLink size={15} /> Google Maps
              </a>
              {user && (
                <>
                  <Link href={`/shops/${shop.id}/edit`} className="btn">
                    <Pencil size={15} /> Bearbeiten
                  </Link>
                  {user.isAdmin && (
                    <ConfirmDeleteButton
                      url={`/api/shops/${shop.id}`}
                      confirmText={`„${shop.name}“ mit allen Bewertungen und Fotos löschen? Im Papierkorb (unter Konto) lässt sich der Laden wiederherstellen.`}
                      redirectTo="/shops"
                    />
                  )}
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4 border-t border-line pt-4 sm:flex-col sm:gap-1 sm:border-0 sm:pt-0">
            <span className="sm:hidden"><ScoreRing score={agg.overall} size={84} /></span>
            <span className="hidden sm:block"><ScoreRing score={agg.overall} size={124} /></span>
            <div className="sm:text-center">
              <div className="text-sm font-medium text-ink/70">{scoreLabel(agg.overall)}</div>
              <div className="text-xs text-ink/40">
                {agg.ratingCount} {agg.ratingCount === 1 ? "Bewertung" : "Bewertungen"}
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* Phones: one column in a useful order (columns use display:contents). */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <div className="contents lg:block lg:space-y-6">
          {agg.ratingCount > 0 && (
            <section className="card order-1 p-5 sm:p-6 lg:order-none">
              <SectionTitle>Kategorien</SectionTitle>
              <CategoryBars values={agg.categories} />
              {(kindSeries.length > 1 || raterNames.length > 1) && (
                <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                  {kindSeries.length > 1 && (
                    <div>
                      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-ink/45">Fleisch vs. Veggie</div>
                      <RadarPanel categories={[...CATEGORIES]} series={kindSeries} height={240} />
                    </div>
                  )}
                  {raterNames.length > 1 && (
                    <div>
                      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-ink/45">Bewerter im Vergleich</div>
                      <RadarPanel
                        categories={[...CATEGORIES]}
                        series={chartRaters.map((n) => ({
                          key: n,
                          name: n,
                          color: chartColors.get(n)!,
                          values: catAvg((r) => r.user.name === n),
                        }))}
                        height={240}
                      />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          <section id="bewertungen" className="order-3 scroll-mt-24 lg:order-none">
            <SectionTitle>Bewertungen</SectionTitle>
            {showConsumptionFilter && (
              <div className="scroll-row mb-3">
                <Link href={`/shops/${id}#bewertungen`} scroll={false} className="pill" data-active={consumptionFilter === "all"}>
                  Alle
                </Link>
                {CONSUMPTIONS.map((c) => (
                  <Link
                    key={c.key}
                    href={`/shops/${id}?art=${c.key}#bewertungen`}
                    scroll={false}
                    className="pill"
                    data-active={consumptionFilter === c.key}
                  >
                    {c.emoji} {c.label}
                    <span className="text-ink/35">{consumptionCounts.get(c.key)}</span>
                  </Link>
                ))}
              </div>
            )}
            {shop.ratings.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/50">
                Noch keine Bewertungen. Mach den Anfang! 🥙
              </p>
            ) : listedRatings.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/50">
                Keine Bewertungen mit „{consumptionLabel(consumptionFilter)}“.
              </p>
            ) : (
              <div className="space-y-3">
                {listedRatings.map((r) => (
                  <article key={r.id} className="card p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-night"
                          style={{ background: userColor(r.user.name, allRaters) }}
                        >
                          {r.user.name.slice(0, 1)}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/users/${r.userId}`} className="font-semibold hover:text-gold">{r.user.name}</Link>
                            <span className={r.kind === "veggie" ? "chip-veg" : "chip-meat"}>{kindLabel(r.kind)}</span>
                            {consumptionLabel(r.consumption) && <span className="chip">{consumptionLabel(r.consumption)}</span>}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-ink/40">
                            <CalendarDays size={11} />
                            {r.visitedAt.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}
                            {r.priceEuro !== null && <> · {formatEuro(r.priceEuro)}</>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {user?.id === r.userId && (
                          <>
                            <EditRatingButton kind={r.kind as Kind} />
                            <ConfirmDeleteButton
                              url={`/api/ratings/${r.id}`}
                              confirmText={`Deine ${r.kind === "veggie" ? "Veggie" : "Fleisch"}-Bewertung${r.photos.length ? " samt Fotos" : ""} löschen? Im Papierkorb (unter Konto) kannst du sie wiederherstellen.`}
                              small
                            />
                          </>
                        )}
                        <span className="font-display text-2xl font-bold tabular-nums text-gold">{formatScore(r.overall)}</span>
                      </div>
                    </div>
                    {(() => {
                      const o = orderFromColumns(r);
                      return (
                        o && (
                          <p className="mt-3 text-xs leading-relaxed text-ink/55">
                            <span className="mr-1">🥙</span>
                            {orderSummary(o, r.kind as Kind)}
                          </p>
                        )
                      );
                    })()}
                    {r.comment && (
                      <p className="mt-3 border-l-2 border-gold/40 pl-3 text-sm italic leading-relaxed text-ink/75">
                        {r.comment}
                      </p>
                    )}
                    <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
                      {CATEGORIES.map((c) => {
                        const v = r[c.key];
                        // Not rated for Mitnahme/Lieferung → left out.
                        return v === null ? null : (
                          <div key={c.key} className="flex items-center justify-between text-sm">
                            <span className="text-ink/55">{c.label}</span>
                            <StarRating value={v} size={14} />
                          </div>
                        );
                      })}
                    </div>
                    {r.photos.length > 0 && (
                      <div className="mt-3 flex gap-2 overflow-x-auto">
                        {r.photos.map((p) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={p.id} src={photoUrl(p.filename)} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="contents lg:block lg:space-y-6">
          <div className="order-2 lg:order-none">
            {user ? (
              <RatingForm shopId={shop.id} existing={existing} defaultKind={defaultKind} presets={presets} />
            ) : (
              <LoginPrompt from={`/shops/${shop.id}`} title="Selbst probiert?" />
            )}
          </div>

          <div className="order-4 lg:order-none">
          <PhotoGallery
            shopId={shop.id}
            canUpload={!!user}
            photos={shop.photos.map((p) => ({
              id: p.id,
              filename: p.filename,
              caption: p.caption,
              by: p.rating?.user.name ?? null,
              canEdit: !!user && (!p.rating || p.rating.userId === user.id),
              date: p.createdAt.toISOString(),
            }))}
          />
          </div>

          <section className="card order-5 overflow-hidden lg:order-none">
            <MiniMap
              height={240}
              interactive
              highlightId={shop.id}
              shops={[agg, ...nearby].map((s) => ({
                id: s.id,
                name: s.name,
                lat: s.lat,
                lng: s.lng,
                overall: s.overall,
                subtitle: s.districtName ?? s.cityName,
                firstPhoto: s.firstPhoto,
              }))}
            />
            {nearby.length > 0 && (
              <div className="p-4">
                <div className="mb-2 text-xs font-medium uppercase tracking-wider text-ink/45">In der Nähe</div>
                <ul className="divide-y divide-line">
                  {nearby.map((s) => (
                    <li key={s.id}>
                      <Link href={`/shops/${s.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-gold">
                        <span className="truncate">{s.name}</span>
                        <span className="flex shrink-0 items-center gap-3 text-xs text-ink/45">
                          {formatDistance(s.km)}
                          <span className="w-8 text-right font-semibold text-ink/80">{formatScore(s.overall)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
